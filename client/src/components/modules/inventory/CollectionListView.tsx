"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Edit2, Layers, Plus, Trash2 } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { createColumnHelper, SortingState } from "@tanstack/react-table";
import { PageHeading } from "@/components/ui/page-heading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { pageLimits } from "@/constants/pageLimits";
import { useNavContext } from "@/contexts/NavContext";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { AppDispatch } from "@/store/store";
import {
  fetchCollectionsThunk,
  invalidateCollectionPages,
  selectCollectionState,
} from "@/store/features/collectionSlice";
import { CollectionDto } from "@/types/dto/collectionDto";
import { getTableSearchDebounceTime } from "@/utils/get-debounce";
import { NavActionButton } from "../navbar/Navbar";
import { CollectionCreateEditModal } from "./CollectionCreateEditModal";
import { CollectionDeleteModal } from "./CollectionDeleteModal";

const columnHelper = createColumnHelper<CollectionDto>();

const SORT_FIELD_MAP: Record<string, "name" | "createdAt" | "updatedAt"> = {
  name: "name",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
};

interface CollectionActionsProps {
  collection: CollectionDto;
  onEdit: (collection: CollectionDto) => void;
  onDelete: (collection: CollectionDto) => void;
}

const CollectionActions = ({
  collection,
  onEdit,
  onDelete,
}: CollectionActionsProps) => (
  <div className="flex items-center justify-end gap-2">
    <Button
      variant="outline"
      className="p-2 text-primary"
      tooltip="Edit collection"
      onClick={() => onEdit(collection)}
    >
      <Edit2 className="size-4" />
    </Button>
    <Button
      variant="danger"
      className="p-2"
      tooltip="Delete collection"
      onClick={() => onDelete(collection)}
    >
      <Trash2 className="size-4" />
    </Button>
  </div>
);

export function CollectionListView() {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();
  const dispatch = useDispatch<AppDispatch>();

  const {
    data: { collectionList },
    status,
  } = useSelector(selectCollectionState);

  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: pageLimits.COLLECTION_LIST,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const debounceCtxRef = useRef({ lastInputAt: 0, lastValueLength: 0 });
  const [sorting, setSorting] = useState<SortingState>([]);

  const [isCreateEditOpen, setIsCreateEditOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedCollection, setSelectedCollection] =
    useState<CollectionDto | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [collectionToDelete, setCollectionToDelete] =
    useState<CollectionDto | null>(null);

  const activePage = pagination.pageIndex + 1;
  const sortBy = sorting[0]?.id ? SORT_FIELD_MAP[sorting[0].id] : "createdAt";
  const sortOrder = sorting[0]
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : "desc";

  const refreshCurrentList = useCallback(() => {
    if (!storeId) return;
    dispatch(invalidateCollectionPages());
    void dispatch(
      fetchCollectionsThunk({
        storeId,
        page: activePage,
        limit: pagination.pageSize,
        query: debouncedQuery || undefined,
        sortBy,
        sortOrder,
      }),
    );
  }, [
    dispatch,
    storeId,
    activePage,
    pagination.pageSize,
    debouncedQuery,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    if (searchTerm === debouncedQuery) return;
    const delay = getTableSearchDebounceTime(
      searchTerm,
      debounceCtxRef.current,
    );
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchTerm);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      dispatch(invalidateCollectionPages());
    }, delay);
    return () => window.clearTimeout(timer);
  }, [searchTerm, debouncedQuery, dispatch]);

  useEffect(() => {
    if (!storeId) return;
    if (collectionList.pages[activePage]) return;
    void dispatch(
      fetchCollectionsThunk({
        storeId,
        page: activePage,
        limit: pagination.pageSize,
        query: debouncedQuery || undefined,
        sortBy,
        sortOrder,
      }),
    );
  }, [
    dispatch,
    storeId,
    activePage,
    pagination.pageSize,
    debouncedQuery,
    sortBy,
    sortOrder,
    collectionList.pages,
  ]);

  const handleOpenCreate = useCallback(() => {
    setModalMode("create");
    setSelectedCollection(null);
    setIsCreateEditOpen(true);
  }, []);

  const handleOpenEdit = useCallback((collection: CollectionDto) => {
    setModalMode("edit");
    setSelectedCollection(collection);
    setIsCreateEditOpen(true);
  }, []);

  const handleOpenDelete = useCallback((collection: CollectionDto) => {
    setCollectionToDelete(collection);
    setIsDeleteOpen(true);
  }, []);

  useEffect(() => {
    setActionButtons(
      <NavActionButton onClick={handleOpenCreate}>
        <Plus size={17} />
        Add Collection
      </NavActionButton>,
    );
  }, [setActionButtons, handleOpenCreate]);

  const currentDocs = collectionList.pages[activePage]?.docs ?? [];

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "thumbnail",
        header: "Thumbnail",
        enableSorting: false,
        cell: (info) => {
          const item = info.row.original;
          return (
            <div className="relative flex size-10 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
              {item.thumbnailUrl ? (
                <Image
                  src={item.thumbnailUrl}
                  alt={item.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <Layers className="size-4 text-muted-foreground" />
              )}
            </div>
          );
        },
        meta: { className: "text-left w-16" },
      }),
      columnHelper.accessor("name", {
        header: "Collection",
        cell: (info) => {
          const item = info.row.original;
          return (
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {item.name}
              </p>
              {item.description && (
                <p className="max-w-md truncate text-xs text-muted-foreground">
                  {item.description}
                </p>
              )}
            </div>
          );
        },
        meta: { className: "text-left" },
      }),
      columnHelper.accessor("productCount", {
        header: "Products",
        enableSorting: false,
        cell: (info) => (
          <Badge variant="secondary" className="tabular-nums">
            {info.getValue()}
          </Badge>
        ),
        meta: { className: "text-left w-28" },
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => (
          <CollectionActions
            collection={info.row.original}
            onEdit={handleOpenEdit}
            onDelete={handleOpenDelete}
          />
        ),
        meta: { className: "text-right w-28" },
      }),
    ],
    [handleOpenEdit, handleOpenDelete],
  );

  return (
    <div className="space-y-4">
      <PageHeading
        title="Collections"
        description="Group products into curated collections with optional imagery for your storefront"
      />

      <div className="flex flex-col items-stretch justify-between gap-3 lg:flex-row lg:items-center">
        <div className="w-full lg:w-72 xl:w-80">
          <SearchInput
            placeholder="Search collections by name..."
            value={searchTerm}
            onValueChange={setSearchTerm}
            className="w-full"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            className="gap-1.5 whitespace-nowrap"
          >
            <Plus size={16} />
            Add Collection
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={currentDocs}
        isLoading={status === "loading" && currentDocs.length === 0}
        pageCount={collectionList.totalPages}
        pagination={pagination}
        onPaginationChange={(updater) => {
          const next =
            typeof updater === "function" ? updater(pagination) : updater;
          if (next.pageSize !== pagination.pageSize) {
            dispatch(invalidateCollectionPages());
            setPagination({ pageIndex: 0, pageSize: next.pageSize });
            return;
          }
          setPagination(next);
        }}
        sorting={sorting}
        onSortingChange={(updater) => {
          const nextState =
            typeof updater === "function" ? updater(sorting) : updater;
          setSorting(nextState);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
          dispatch(invalidateCollectionPages());
        }}
        emptyState={
          <EmptyState
            icon={<Layers className="size-8 text-muted-foreground/80" />}
            title="No collections found"
            description="Create collections with images to curate and showcase groups of products on your storefront."
            action={
              <Button onClick={handleOpenCreate}>
                <Plus size={17} />
                Add Collection
              </Button>
            }
          />
        }
      />

      <CollectionCreateEditModal
        openState={isCreateEditOpen}
        onClose={() => setIsCreateEditOpen(false)}
        onSuccess={refreshCurrentList}
        mode={modalMode}
        collection={selectedCollection}
      />

      <CollectionDeleteModal
        openState={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onSuccess={refreshCurrentList}
        collection={collectionToDelete}
      />
    </div>
  );
}
