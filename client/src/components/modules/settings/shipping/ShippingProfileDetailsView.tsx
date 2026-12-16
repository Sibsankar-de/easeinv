"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch } from "@/store/store";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  addProductsToShippingProfileThunk,
  clearCurrentShippingProfile,
  fetchShippingProfileByIdThunk,
  invalidateShippingProfilePages,
  removeProductFromShippingProfileThunk,
  selectShippingProfileState,
} from "@/store/features/shippingProfileSlice";
import {
  searchProductsThunk,
  selectInventoryState,
} from "@/store/features/inventorySlice";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeading } from "@/components/ui/page-heading";
import { MetricCard, MetricGrid } from "@/components/ui/metric-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchableInput } from "@/components/ui/searchable-input";
import { SelectableItem } from "@/components/ui/selectable-input-dropdown";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormSkeleton } from "@/components/ui/skeleton";
import {
  ShippingRuleDto,
  ShippingRuleType,
  ShippingZoneDto,
  ShippingZoneType,
} from "@/types/dto/shippingProfileDto";
import { ProductDto } from "@/types/dto/productDto";
import {
  StockStatusBadgeVariantMap,
  StockStatusMap,
} from "@/constants/productConstants";
import { convertUnit } from "@/utils/conversion";
import { toast } from "@/utils/toast";
import {
  ArrowLeft,
  DollarSign,
  Edit2,
  Globe,
  Layers,
  Map,
  MapPin,
  Package,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from "lucide-react";
import { ShippingProfileDeleteModal } from "./modals/ShippingProfileDeleteModal";
import { ShippingZoneModal } from "./modals/ShippingZoneModal";
import { ShippingZoneDeleteModal } from "./modals/ShippingZoneDeleteModal";
import { ShippingRuleModal } from "./modals/ShippingRuleModal";
import { ShippingRuleDeleteModal } from "./modals/ShippingRuleDeleteModal";

interface ShippingProfileDetailsViewProps {
  profileId?: string;
}

const getZoneTypeBadge = (type: ShippingZoneType) => {
  switch (type) {
    case ShippingZoneType.PINCODE:
      return (
        <Badge variant="info" className="gap-1">
          <MapPin className="size-3" />
          <span>Pincode</span>
        </Badge>
      );
    case ShippingZoneType.CITY:
      return (
        <Badge variant="info" className="gap-1">
          <MapPin className="size-3" />
          <span>City</span>
        </Badge>
      );
    case ShippingZoneType.STATE:
      return (
        <Badge variant="secondary" className="gap-1">
          <Map className="size-3" />
          <span>State</span>
        </Badge>
      );
    case ShippingZoneType.COUNTRY:
      return (
        <Badge variant="outline" className="gap-1">
          <Globe className="size-3" />
          <span>Country</span>
        </Badge>
      );
  }
};

const getRuleTypeBadge = (type: ShippingRuleType) => {
  switch (type) {
    case ShippingRuleType.FLAT:
      return <Badge variant="secondary">Flat Rate</Badge>;
    case ShippingRuleType.PRICE_BASED:
      return <Badge variant="primary">Order Subtotal</Badge>;
    case ShippingRuleType.WEIGHT_BASED:
      return <Badge variant="info">Weight Based</Badge>;
  }
};

const getRuleRangeText = (
  rule: ShippingRuleDto,
  currencySymbol: string,
): string => {
  if (rule.type === ShippingRuleType.FLAT) {
    return "All orders";
  }
  const min = rule.minValue ?? 0;
  if (rule.type === ShippingRuleType.PRICE_BASED) {
    return rule.maxValue !== null
      ? `${currencySymbol}${min} – ${currencySymbol}${rule.maxValue}`
      : `${currencySymbol}${min} and above`;
  }
  if (rule.type === ShippingRuleType.WEIGHT_BASED) {
    return rule.maxValue !== null
      ? `${min} – ${rule.maxValue}`
      : `${min} and above`;
  }
  return "All orders";
};

export const ShippingProfileDetailsView: React.FC<
  ShippingProfileDetailsViewProps
> = ({ profileId: propProfileId }) => {
  const params = useParams();
  const profileId = propProfileId || (params?.profile_id as string);
  const { storeId, navigate } = useStoreNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const {
    data: { currentProfile },
    getStatus,
    productActionStatus,
  } = useSelector(selectShippingProfileState);
  const { searchStatus } = useSelector(selectInventoryState);
  const {
    data: { currencySymbol, storeSettings },
  } = useSelector(selectCurrentStoreState);

  // Product search state
  const [productQuery, setProductQuery] = useState("");
  const [productSearchResults, setProductSearchResults] = useState<
    ProductDto[]
  >([]);

  // Modal states
  const [isDeleteProfileOpen, setIsDeleteProfileOpen] = useState(false);

  const [zoneModalState, setZoneModalState] = useState<{
    open: boolean;
    zone: ShippingZoneDto | null;
  }>({ open: false, zone: null });

  const [deleteZoneState, setDeleteZoneState] = useState<{
    open: boolean;
    zone: ShippingZoneDto | null;
  }>({ open: false, zone: null });

  const [ruleModalState, setRuleModalState] = useState<{
    open: boolean;
    profileId?: string | null;
    zoneId?: string | null;
    targetName?: string;
    rule: ShippingRuleDto | null;
  }>({ open: false, rule: null });

  const [deleteRuleState, setDeleteRuleState] = useState<{
    open: boolean;
    rule: ShippingRuleDto | null;
  }>({ open: false, rule: null });

  const loadProfile = () => {
    if (storeId && profileId) {
      dispatch(fetchShippingProfileByIdThunk({ storeId, profileId }));
    }
  };

  useEffect(() => {
    loadProfile();
    return () => {
      dispatch(clearCurrentShippingProfile());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, profileId]);

  const assignedProducts = useMemo(
    () => currentProfile?.products ?? [],
    [currentProfile?.products],
  );

  const assignedProductIds = useMemo(
    () => new Set(assignedProducts.map((p) => p.id)),
    [assignedProducts],
  );

  const availableSearchResults = useMemo(
    () => productSearchResults.filter((p) => !assignedProductIds.has(p.id)),
    [productSearchResults, assignedProductIds],
  );

  const handleSearchProducts = (query: string) => {
    if (!storeId || query.trim().length < 2) return;
    dispatch(searchProductsThunk({ storeId, query }))
      .unwrap()
      .then((res: ProductDto[]) => {
        setProductSearchResults(res || []);
      });
  };

  const handleAddProduct = (product: ProductDto) => {
    if (!storeId || !currentProfile) return;
    setProductQuery("");
    setProductSearchResults([]);
    dispatch(
      addProductsToShippingProfileThunk({
        storeId,
        profileId: currentProfile.id,
        productIds: [product.id],
      }),
    )
      .unwrap()
      .then(() => {
        toast.success(`${product.name} added to shipping profile`);
        dispatch(invalidateShippingProfilePages());
      });
  };

  const handleRemoveProduct = (productId: string, productName: string) => {
    if (!storeId || !currentProfile) return;
    dispatch(
      removeProductFromShippingProfileThunk({
        storeId,
        profileId: currentProfile.id,
        productId,
      }),
    )
      .unwrap()
      .then(() => {
        toast.success(`${productName} removed from shipping profile`);
        dispatch(invalidateShippingProfilePages());
      });
  };

  if (getStatus === "loading" && !currentProfile) {
    return (
      <div className="space-y-6">
        <FormSkeleton rows={4} />
      </div>
    );
  }

  if (!currentProfile) {
    return (
      <EmptyState
        icon={<Truck className="size-8 text-muted-foreground" />}
        title="Shipping profile not found"
        description="The shipping profile you are looking for does not exist or has been removed."
        action={
          <Button
            variant="outline"
            onClick={() => navigate("/settings/shipping")}
          >
            <ArrowLeft className="size-4" />
            Back to Shipping Profiles
          </Button>
        }
      />
    );
  }

  const profile = currentProfile;
  const totalZoneRules = profile.zones.reduce(
    (sum, z) => sum + (z.rules?.length || 0),
    0,
  );
  const totalRules = profile.rules.length + totalZoneRules;
  const isProductMutating = productActionStatus === "loading";

  const renderRulesTable = (
    rules: ShippingRuleDto[],
    targetZone?: ShippingZoneDto,
  ) => {
    if (!rules || rules.length === 0) {
      return (
        <div className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
          No rate rules defined yet.
        </div>
      );
    }

    return (
      <div className="overflow-hidden rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Rule Name</TableHead>
              <TableHead>Condition Type</TableHead>
              <TableHead>Range / Bracket</TableHead>
              <TableHead>Shipping Fee</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((rule) => (
              <TableRow key={rule.id}>
                <TableCell className="font-medium text-foreground">
                  {rule.name}
                </TableCell>
                <TableCell>{getRuleTypeBadge(rule.type)}</TableCell>
                <TableCell className="text-muted-foreground">
                  {getRuleRangeText(rule, currencySymbol)}
                </TableCell>
                <TableCell className="font-semibold tabular-nums">
                  {rule.rate === 0 ? (
                    <Badge variant="success">FREE</Badge>
                  ) : (
                    `${currencySymbol}${rule.rate.toFixed(2)}`
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      tooltip="Edit Rule"
                      aria-label={`Edit ${rule.name}`}
                      onClick={() =>
                        setRuleModalState({
                          open: true,
                          profileId: targetZone ? null : profile.id,
                          zoneId: targetZone ? targetZone.id : null,
                          targetName: targetZone
                            ? targetZone.name
                            : profile.name,
                          rule,
                        })
                      }
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button
                      variant="danger"
                      size="icon-sm"
                      tooltip="Delete Rule"
                      aria-label={`Delete ${rule.name}`}
                      onClick={() => setDeleteRuleState({ open: true, rule })}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title={profile.name}
        description={
          profile.description ||
          "Manage delivery zones, rate rules, and assigned products for this profile."
        }
        meta={
          <>
            {profile.isDefault && <Badge variant="primary">Default</Badge>}
            <Badge variant={profile.isActive ? "success" : "secondary"}>
              {profile.isActive ? "Active" : "Inactive"}
            </Badge>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => navigate(`/settings/shipping/${profile.id}/edit`)}
            >
              <Pencil className="size-4" />
              Edit Profile
            </Button>
            <Button
              variant="danger"
              onClick={() => setIsDeleteProfileOpen(true)}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </>
        }
      />

      <MetricGrid columns={4}>
        <MetricCard
          label="Delivery Zones"
          value={String(profile.zones.length)}
          helper="Configured regions & postal codes"
          icon={Globe}
          tone="info"
        />
        <MetricCard
          label="Rate Rules"
          value={String(totalRules)}
          helper={`${profile.rules.length} general · ${totalZoneRules} zone rules`}
          icon={Layers}
          tone="primary"
        />
        <MetricCard
          label="Assigned Products"
          value={String(assignedProducts.length)}
          helper="Products using this profile"
          icon={Package}
          tone="success"
        />
        <MetricCard
          label="Fallback Rate"
          value={`${currencySymbol}${profile.fallbackRate.toFixed(2)}`}
          helper="Applied when no rule matches"
          icon={Truck}
          tone="warning"
        />
      </MetricGrid>

      {/* Products Section */}
      <Card>
        <CardHeader
          className="px-5"
          icon={<Package />}
          title="Products"
          description="Add or remove products covered by this shipping profile."
          action={
            <Badge variant="secondary" className="tabular-nums">
              {assignedProducts.length} product
              {assignedProducts.length === 1 ? "" : "s"}
            </Badge>
          }
        />
        <CardContent className="space-y-4 px-5">
          <div className="max-w-md">
            <SearchableInput
              items={availableSearchResults}
              value={productQuery}
              placeholder="Search products by name, SKU, or barcode to add..."
              minCharsToSearch={2}
              trimQuery
              isLoading={searchStatus === "loading" || isProductMutating}
              onSearch={handleSearchProducts}
              onChange={setProductQuery}
              getLabel={(p) => p.name}
              onSelect={handleAddProduct}
              closeOnEmpty={false}
            >
              {(items) =>
                items.map((p, idx) => (
                  <SelectableItem
                    key={p.id}
                    item={p}
                    index={idx}
                    className="flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {p.name}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        SKU {p.sku}
                      </p>
                    </div>
                    <Badge variant={StockStatusBadgeVariantMap[p.stockStatus]}>
                      {StockStatusMap[p.stockStatus]}
                    </Badge>
                  </SelectableItem>
                ))
              }
            </SearchableInput>
          </div>

          {assignedProducts.length === 0 ? (
            <EmptyState
              icon={<Package className="size-7 text-muted-foreground" />}
              title="No products assigned"
              description="Search above to assign products to this shipping profile."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Buying Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignedProducts.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell>
                        <Link
                          href={`/stores/${storeId}/inventory/product/${product.id}/edit`}
                          className="flex items-center gap-3 font-medium text-foreground hover:text-primary"
                        >
                          <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
                            {product.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={product.thumbnailUrl}
                                alt={product.name}
                                className="size-full object-cover"
                              />
                            ) : (
                              <Package className="size-4 text-muted-foreground" />
                            )}
                          </div>
                          <span className="truncate">{product.name}</span>
                        </Link>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {product.sku}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {currencySymbol}
                        {product.buyingPricePerQuantity.toFixed(2)} /{" "}
                        {convertUnit(
                          product.stockUnit,
                          storeSettings.customUnits,
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              StockStatusBadgeVariantMap[product.stockStatus]
                            }
                          >
                            {StockStatusMap[product.stockStatus]}
                          </Badge>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {product.totalStock}{" "}
                            {convertUnit(
                              product.stockUnit,
                              storeSettings.customUnits,
                            )}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="danger"
                          size="icon-sm"
                          disabled={isProductMutating}
                          tooltip="Remove from profile"
                          aria-label={`Remove ${product.name}`}
                          onClick={() =>
                            handleRemoveProduct(product.id, product.name)
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* General Shipping Rates */}
      <Card>
        <CardHeader
          className="flex-wrap px-5 sm:flex-nowrap"
          icon={<DollarSign />}
          title="General Shipping Rates"
          description="Standard rates applied when an order destination does not match a specific zone or zone rate bracket."
          action={
            <Button
              onClick={() =>
                setRuleModalState({
                  open: true,
                  profileId: profile.id,
                  zoneId: null,
                  targetName: profile.name,
                  rule: null,
                })
              }
            >
              <Plus />
              Add Rate Rule
            </Button>
          }
        />
        <CardContent className="px-5">
          {renderRulesTable(profile.rules)}
        </CardContent>
      </Card>

      {/* Delivery Zones & Zone Rates */}
      <Card>
        <CardHeader
          className="flex-wrap px-5 sm:flex-nowrap"
          icon={<Globe />}
          title="Delivery Zones & Zone Rates"
          description="Configure geographic zones by postal codes, city, state, or country with customized rate brackets."
          action={
            <Button
              onClick={() => setZoneModalState({ open: true, zone: null })}
            >
              <Plus />
              Add Delivery Zone
            </Button>
          }
        />
        <CardContent className="px-5">
          {profile.zones.length === 0 ? (
            <EmptyState
              icon={<Globe className="size-7 text-muted-foreground" />}
              title="No delivery zones added"
              description="Add zones to target specific delivery postal codes, cities, states, or countries."
              action={
                <Button
                  variant="outline"
                  onClick={() => setZoneModalState({ open: true, zone: null })}
                >
                  <Plus />
                  Add Delivery Zone
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {profile.zones.map((zone) => (
                <div
                  key={zone.id}
                  className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
                >
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {zone.name}
                      </span>
                      {getZoneTypeBadge(zone.type)}
                      <Badge variant="outline" className="font-mono text-xs">
                        Code: {zone.code}
                      </Badge>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        variant="outline"
                        onClick={() =>
                          setRuleModalState({
                            open: true,
                            profileId: null,
                            zoneId: zone.id,
                            targetName: zone.name,
                            rule: null,
                          })
                        }
                      >
                        <Plus />
                        Add Rule
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={() => setZoneModalState({ open: true, zone })}
                        tooltip="Edit Zone"
                        aria-label={`Edit ${zone.name}`}
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        variant="danger"
                        size="icon-sm"
                        onClick={() => setDeleteZoneState({ open: true, zone })}
                        tooltip="Delete Zone"
                        aria-label={`Delete ${zone.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {renderRulesTable(zone.rules || [], zone)}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <ShippingProfileDeleteModal
        openState={isDeleteProfileOpen}
        onClose={() => setIsDeleteProfileOpen(false)}
        profile={profile}
        onSuccess={() => navigate("/settings/shipping")}
      />

      <ShippingZoneModal
        openState={zoneModalState.open}
        onClose={() => setZoneModalState({ open: false, zone: null })}
        profileId={profile.id}
        zone={zoneModalState.zone}
        onSuccess={loadProfile}
      />

      <ShippingZoneDeleteModal
        openState={deleteZoneState.open}
        onClose={() => setDeleteZoneState({ open: false, zone: null })}
        zone={deleteZoneState.zone}
        onSuccess={loadProfile}
      />

      <ShippingRuleModal
        openState={ruleModalState.open}
        onClose={() =>
          setRuleModalState({
            open: false,
            profileId: null,
            zoneId: null,
            targetName: undefined,
            rule: null,
          })
        }
        profileId={ruleModalState.profileId}
        zoneId={ruleModalState.zoneId}
        targetName={ruleModalState.targetName}
        rule={ruleModalState.rule}
        onSuccess={loadProfile}
      />

      <ShippingRuleDeleteModal
        openState={deleteRuleState.open}
        onClose={() => setDeleteRuleState({ open: false, rule: null })}
        rule={deleteRuleState.rule}
        onSuccess={loadProfile}
      />
    </div>
  );
};
