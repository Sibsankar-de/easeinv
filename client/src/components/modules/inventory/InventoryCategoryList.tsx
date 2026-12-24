"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Edit2, Trash2, FolderTree } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { createColumnHelper, SortingState } from "@tanstack/react-table";
import { CategoryDto } from "@/types/dto/categoryDto";
import { AppDispatch } from "@/store/store";
import {
  fetchCategoriesPagedThunk,
  invalidateCategoryPages,
  selectInventoryState,
} from "@/store/features/inventorySlice";
import { Button } from "@/components/ui/button";
import { pageLimits } from "@/constants/pageLimits";
import { EmptyState } from "@/components/ui/empty-state";
import { DataTable } from "@/components/ui/data-table";
import { SearchInput } from "@/components/ui/search-input";
import { getTableSearchDebounceTime } from "@/utils/get-debounce";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "../navbar/Navbar";
import { CategoryCreateEditModal } from "./CategoryCreateEditModal";
import { CategoryDeleteModal } from "./CategoryDeleteModal";

const columnHelper = createColumnHelper<CategoryDto>();

const SORT_FIELD_MAP: Record<string, "name" | "createdAt" | "updatedAt"> = {
  name: "name",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
};

interface CategoryActionsProps {
  category: CategoryDto;
  onEdit: (cat: CategoryDto) => void;
  onDelete: (cat: CategoryDto) => void;
}

const CategoryActions = ({
  category,
  onEdit,
  onDelete,
}: CategoryActionsProps) => (
  <div className="flex items-center justify-end gap-2">
    <Button
      variant="outline"
      className="p-2 text-primary"
      tooltip="Edit category"
      onClick={() => onEdit(category)}
    >
      <Edit2 className="size-4" />
    </Button>
    <Button
      variant="danger"
      className="p-2"
      tooltip="Delete category"
      onClick={() => onDelete(category)}
    >
      <Trash2 className="size-4" />
    </Button>
  </div>
);

export const InventoryCategoryList = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();
  const dispatch = useDispatch<AppDispatch>();

  const {
    data: { categoryPages },
    categoryPagedStatus,
  } = useSelector(selectInventoryState);

  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: pageLimits.CATEGORY_LIST,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const debounceCtxRef = useRef({ lastInputAt: 0, lastValueLength: 0 });
  const [sorting, setSorting] = useState<SortingState>([]);

  const [isCreateEditModalOpen, setIsCreateEditModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedCategory, setSelectedCategory] = useState<CategoryDto | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<CategoryDto | null>(
    null,
  );

  const activePage = pagination.pageIndex + 1;
  const sortBy = sorting[0]?.id ? SORT_FIELD_MAP[sorting[0].id] : "createdAt";
  const sortOrder = sorting[0]
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : "desc";

  const refreshCurrentList = useCallback(() => {
    if (!storeId) return;
    dispatch(invalidateCategoryPages());
    void dispatch(
      fetchCategoriesPagedThunk({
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
      dispatch(invalidateCategoryPages());
    }, delay);
    return () => window.clearTimeout(timer);
  }, [searchTerm, debouncedQuery, dispatch]);

  useEffect(() => {
    if (!storeId) return;
    if (categoryPages.pages[activePage]) return;
    void dispatch(
      fetchCategoriesPagedThunk({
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
    categoryPages.pages,
  ]);

  const handleOpenCreate = useCallback(() => {
    setModalMode("create");
    setSelectedCategory(null);
    setIsCreateEditModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((category: CategoryDto) => {
    setModalMode("edit");
    setSelectedCategory(category);
    setIsCreateEditModalOpen(true);
  }, []);

  const handleOpenDelete = useCallback((category: CategoryDto) => {
    setCategoryToDelete(category);
    setIsDeleteModalOpen(true);
  }, []);

  useEffect(() => {
    setActionButtons(
      <NavActionButton onClick={handleOpenCreate}>
        <Plus size={17} />
        Add Category
      </NavActionButton>,
    );
  }, [setActionButtons, handleOpenCreate]);

  const currentDocs = categoryPages.pages[activePage]?.docs ?? [];

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "sno",
        header: "Sno",
        enableSorting: false,
        cell: (info) => (
          <span className="text-primary">
            {pagination.pageIndex * pagination.pageSize + info.row.index + 1}
          </span>
        ),
        meta: { className: "text-left w-16" },
      }),
      columnHelper.accessor("name", {
        header: "Category Name",
        cell: (info) => (
          <span className="font-medium text-foreground">{info.getValue()}</span>
        ),
        meta: { className: "text-left" },
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => (
          <CategoryActions
            category={info.row.original}
            onEdit={handleOpenEdit}
            onDelete={handleOpenDelete}
          />
        ),
        meta: { className: "text-right" },
      }),
    ],
    [pagination.pageIndex, pagination.pageSize, handleOpenEdit, handleOpenDelete],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-stretch justify-between gap-3 lg:flex-row lg:items-center">
        <div className="w-full lg:w-72 xl:w-80">
          <SearchInput
            placeholder="Search category by name..."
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
            Add Category
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={currentDocs}
        isLoading={categoryPagedStatus === "loading" && currentDocs.length === 0}
        pageCount={categoryPages.totalPages}
        pagination={pagination}
        onPaginationChange={(updater) => {
          const next =
            typeof updater === "function" ? updater(pagination) : updater;
          if (next.pageSize !== pagination.pageSize) {
            dispatch(invalidateCategoryPages());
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
          dispatch(invalidateCategoryPages());
        }}
        emptyState={
          <EmptyState
            icon={<FolderTree className="size-8 text-muted-foreground/80" />}
            title="No categories found"
            description="Organize your product catalog by creating product categories."
            action={
              <Button onClick={handleOpenCreate}>
                <Plus size={17} />
                Add Category
              </Button>
            }
          />
        }
      />

      <CategoryCreateEditModal
        openState={isCreateEditModalOpen}
        onClose={() => setIsCreateEditModalOpen(false)}
        onSuccess={refreshCurrentList}
        mode={modalMode}
        category={selectedCategory}
      />

      <CategoryDeleteModal
        openState={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onSuccess={refreshCurrentList}
        category={categoryToDelete}
      />
    </div>
  );
};
