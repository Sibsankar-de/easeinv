"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import { useDispatch, useSelector } from "react-redux";
import { Check, ChevronsUpDown, Plus, Store } from "lucide-react";
import { cn } from "@/utils/cn";
import { selectStoreState, fetchStoreList } from "@/store/features/storeSlice";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { AppDispatch } from "@/store/store";
import { StoreDto } from "@/types/dto/storeDto";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";

// Two-letter initials from store name
function storeInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

// Deterministic hue from store id
function storeHue(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

function StoreAvatar({ store, size = 28 }: { store: StoreDto; size?: number }) {
  const hue = storeHue(store.id);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-md font-semibold leading-none text-white select-none"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: `hsl(${hue}, 62%, 46%)`,
      }}
    >
      {storeInitials(store.name)}
    </span>
  );
}

export function StoreSelector() {
  const router = useRouter();
  const params = useParams();
  const currentStoreId = params?.store_id as string | undefined;

  const dispatch = useDispatch<AppDispatch>();
  const {
    data: { storeList },
    status,
  } = useSelector(selectStoreState);
  const {
    data: { currentStore },
  } = useSelector(selectCurrentStoreState);


  // Fetch once
  useEffect(() => {
    if (status === "idle") dispatch(fetchStoreList());
  }, [dispatch, status]);

  const handleSelect = (store: StoreDto) => {
    if (store.id !== currentStoreId) {
      router.push(`/stores/${store.id}/dashboard`);
    }
  };

  const isLoading = status === "loading";
  const hasStore = !!currentStore?.id;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id="store-selector-trigger"
        className={cn(
          "flex items-center gap-2 rounded-lg px-1.5 py-1 outline-none select-none sm:gap-2.5 sm:pr-2.5",
          "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-muted",
        )}
      >
        {hasStore ? (
          <StoreAvatar store={currentStore} size={28} />
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Store className="size-4 text-muted-foreground" />
          </span>
        )}
        <div className="text-left max-sm:hidden">
          <p className="max-w-32 truncate text-sm leading-tight font-medium">
            {currentStore?.name ?? "Select store"}
          </p>
          <p className="text-xs leading-tight text-muted-foreground capitalize">
            {currentStore?.type?.toLowerCase() ?? "store"}
          </p>
        </div>
        {isLoading ? (
          <Spinner className="text-muted-foreground max-sm:hidden" />
        ) : (
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground max-sm:hidden" />
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Your stores</DropdownMenuLabel>
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
              <Spinner />
              Loading…
            </div>
          )}
          {!isLoading && storeList.length === 0 && (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No stores found
            </p>
          )}
          {!isLoading &&
            storeList.map((store) => {
              const isActive = store.id === currentStoreId;
              return (
                <DropdownMenuItem
                  key={store.id}
                  onClick={() => handleSelect(store)}
                  className="gap-2.5 py-1.5"
                >
                  <StoreAvatar store={store} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm leading-tight font-medium">
                      {store.name}
                    </p>
                    <p className="truncate text-xs leading-tight text-muted-foreground capitalize">
                      {store.type?.toLowerCase() ?? "store"}
                    </p>
                  </div>
                  {isActive ? (
                    <Check className="text-primary" />
                  ) : (
                    <Badge
                      variant={store.role?.toLowerCase() === "owner" ? "warning" : "info"}
                      className="h-4.5 px-1.5 text-[10px] capitalize"
                    >
                      {store.role?.toLowerCase()}
                    </Badge>
                  )}
                </DropdownMenuItem>
              );
            })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/profile#stores")}>
          <Plus />
          Manage stores
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
