"use client";

import Link from "next/link";
import { Select } from "@/components/ui/select";
import {
  Plus,
  Edit2,
  Trash2,
  PackageSearch,
  ListFilterPlus,
} from "lucide-react";
import * as React from "react";
import { useEffect, useMemo, useState } from "react";
import { SelectOptionType } from "@/types/SelectType";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchProducts,
  selectInventoryState,
  invalidateProductPages,
} from "@/store/features/inventorySlice";
import { CategoryDto } from "@/types/dto/categoryDto";
import { ProductDto } from "@/types/dto/productDto";
import { Button } from "@/components/ui/button";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { pageLimits } from "@/constants/pageLimits";
import { EmptyState } from "@/components/ui/empty-state";
import { DataTable } from "@/components/ui/data-table";
import { createColumnHelper, SortingState } from "@tanstack/react-table";
import { formatDateStr } from "@/utils/formatDate";
import { convertUnit } from "@/utils/conversion";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { ProductDeleteModal } from "./ProductDeleteModal";
import { getTableSearchDebounceTime } from "@/utils/get-debounce";
import { SearchInput } from "@/components/ui/search-input";
import { NavActionButton } from "../navbar/Navbar";
import { useNavContext } from "@/contexts/NavContext";
import { Badge } from "@/components/ui/badge";
import {
  StockStatusBadgeVariantMap,
  StockStatusMap,
} from "@/constants/productConstants";
import { ExportButton } from "@/components/ui/export-button";
import { downloadExportFile } from "@/utils/export-utils";

const columnHelper = createColumnHelper<ProductDto>();

const ProductActions = ({ product }: { product: ProductDto }) => {
  const { navigate } = useStoreNavigation();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <div className="flex items-center justify-end gap-2">
      <Button
        variant="outline"
        className="p-2 text-primary"
        tooltip="Edit product"
        onClick={() => navigate(`/inventory/product/${product?.id}/edit`)}
      >
        <Edit2 className="w-4 h-4" />
      </Button>
      <Button
        variant="danger"
        className="p-2"
        tooltip="Delete product"
        onClick={() => setIsDeleteOpen(true)}
      >
        <Trash2 className="w-4 h-4" />
      </Button>
      <ProductDeleteModal
        openState={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        product={product}
      />
    </div>
  );
};

export const InventoryProductList = () => {
  const { storeId, navigate } = useStoreNavigation();
  const { setActionButtons } = useNavContext();

  const dispatch = useDispatch();
  const {
    data: { productList, categoryList },
    status,
  } = useSelector(selectInventoryState);

  const categoryOptions: SelectOptionType[] = useMemo(
    () => [
      { value: "All Categories", key: "all" },
      ...categoryList.map((cat: CategoryDto) => ({
        value: cat.name,
        key: cat.id,
      })),
    ],
    [categoryList],
  );
  const {
    data: { storeSettings, currencySymbol },
  } = useSelector(selectCurrentStoreState);

  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: pageLimits.PRODUCT_LIST,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const debounceCtx = React.useRef({ lastInputAt: 0, lastValueLength: 0 });
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (format: "xlsx" | "csv") => {
    setIsExporting(true);
    const sortField = sorting[0]?.id || "createdAt";
    const sortOrder = sorting[0]?.desc ? "desc" : "asc";

    await downloadExportFile({
      endpoint: `/products/${storeId}/export`,
      params: {
        format,
        query: debouncedSearchTerm || undefined,
        categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
        sortBy: sortField,
        sortOrder,
      },
      defaultFilename: `inventory_${storeId}_${new Date().toISOString().slice(0, 10)}.${format}`,
      format,
    });
    setIsExporting(false);
  };

  const currentPage = pagination.pageIndex + 1;

  // Debounce effect
  useEffect(() => {
    if (searchTerm === debouncedSearchTerm) {
      return;
    }
    const delay = getTableSearchDebounceTime(searchTerm, debounceCtx.current);
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
      dispatch(invalidateProductPages());
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm, debouncedSearchTerm, dispatch]);

  useEffect(() => {
    if (!productList.pages[currentPage]) {
      const sortField = sorting[0]?.id;
      const sortOrder = sorting[0]?.desc ? "desc" : "asc";

      dispatch(
        fetchProducts({
          storeId,
          page: currentPage,
          limit: pagination.pageSize,
          query: debouncedSearchTerm || undefined,
          categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
          sortBy: sortField,
          sortOrder,
        }),
      );
    }
  }, [
    dispatch,
    storeId,
    currentPage,
    pagination.pageSize,
    productList.pages,
    debouncedSearchTerm,
    selectedCategory,
    sorting,
  ]);

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "sno",
        header: "Sno",
        enableSorting: false,
        cell: (info) => (
          <span className="text-primary">{info.row.index + 1}</span>
        ),
        meta: { className: "text-left w-16" },
      }),
      columnHelper.accessor("name", {
        header: "Product Name",
        cell: (info) => (
          <Link
            href={`/stores/${storeId}/inventory/product/${info.row.original.id}/edit`}
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          >
            {info.getValue()}
          </Link>
        ),
        meta: { className: "text-left" },
      }),
      columnHelper.accessor("sku", {
        header: "SKU",
        cell: (info) => (
          <span className="text-muted-foreground">{info.getValue()}</span>
        ),
        meta: { className: "text-center" },
      }),
      columnHelper.accessor("categories", {
        header: "Category",
        enableSorting: false,
        cell: (info) => {
          const categories = info.getValue();
          return categories && categories.length > 0 ? (
            <div className="flex flex-wrap gap-2 items-center justify-center">
              <Badge variant="primary">{categories[0].name}</Badge>
              {categories.length > 1 && (
                <p className="text-muted-foreground/80 text-xs font-semibold">
                  +{(info.getValue()?.length || 0) - 1}
                </p>
              )}
            </div>
          ) : (
            <span className="text-muted-foreground/80">Not provided</span>
          );
        },
        meta: { className: "text-center" },
      }),
      columnHelper.display({
        id: "price-qty",
        header: "Price / Qty",
        enableSorting: false,
        cell: (info) => (
          <span className="text-foreground">
            <span>
              {currencySymbol}
              {Number(info.row.original.buyingPricePerQuantity?.toFixed(2))}
            </span>{" "}
            <span>/</span>{" "}
            <span>
              {convertUnit(
                info.row.original.stockUnit,
                storeSettings.customUnits,
              )}
            </span>
          </span>
        ),
        meta: { className: "text-center" },
      }),
      columnHelper.accessor("stockStatus", {
        header: "Status",
        cell: (info) => {
          const stockStatus = info.getValue();
          return (
            <div className="flex items-center justify-center">
              <Badge variant={StockStatusBadgeVariantMap[stockStatus]}>
                {StockStatusMap[stockStatus]}
              </Badge>
            </div>
          );
        },
        meta: { className: "text-center" },
      }),
      columnHelper.accessor("createdAt", {
        header: "Date added",
        cell: (info) => (
          <span className="text-muted-foreground">
            {info.getValue() ? formatDateStr(info.getValue()!).dashedDate : "-"}
          </span>
        ),
        meta: { className: "text-center" },
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => <ProductActions product={info.row.original} />,
        meta: { className: "text-right" },
      }),
    ],
    [storeId, storeSettings.customUnits, currencySymbol],
  );

  const pageData = useMemo(
    () => productList.pages?.[currentPage]?.docs || [],
    [productList, currentPage],
  );

  useEffect(() => {
    setActionButtons(
      <NavActionButton
        onClick={() => {
          navigate(`/inventory/add-product`);
        }}
      >
        <Plus size={17} />
        Add Product
      </NavActionButton>,
    );
  }, [setActionButtons, navigate]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="w-full lg:w-72 xl:w-80">
          <SearchInput
            placeholder="Search products by name or SKU..."
            value={searchTerm}
            onValueChange={(val) => setSearchTerm(val)}
            className="w-full"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-end">
          <div className="flex items-center gap-2.5 flex-1 sm:flex-initial">
            <div className="flex-1 sm:w-44">
              <Select
                options={categoryOptions}
                value={selectedCategory}
                onChange={(val) => {
                  setSelectedCategory(val);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  dispatch(invalidateProductPages());
                }}
                placeholder="Select category"
                className="w-full"
                dropdownClass="max-h-100"
                icon={<ListFilterPlus size={18} />}
              />
            </div>

            <ExportButton onExport={handleExport} loading={isExporting} />
          </div>

          <Button
            variant="primary"
            onClick={() => navigate("/inventory/add-product")}
            className="gap-1.5 whitespace-nowrap justify-center"
          >
            <Plus size={16} />
            Add Product
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={pageData}
        isLoading={status === "loading"}
        pageCount={productList.totalPages}
        pagination={pagination}
        onPaginationChange={(updater) => {
          const next =
            typeof updater === "function" ? updater(pagination) : updater;
          if (next.pageSize !== pagination.pageSize) {
            dispatch(invalidateProductPages());
            setPagination({ ...next, pageIndex: 0 });
          } else {
            setPagination(next);
          }
        }}
        sorting={sorting}
        onSortingChange={(updater) => {
          const nextState =
            typeof updater === "function" ? updater(sorting) : updater;
          setSorting(nextState);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
          dispatch(invalidateProductPages());
        }}
        emptyState={
          <EmptyState
            icon={<PackageSearch className="w-8 h-8 text-muted-foreground/80" />}
            title="No products found"
            description="Your inventory is empty. Start adding products to manage your stock and create invoices."
            action={
              <Button onClick={() => navigate("/inventory/add-product")}>
                <Plus size={17} />
                Add new product
              </Button>
            }
          />
        }
      />
    </div>
  );
};
