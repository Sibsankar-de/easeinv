"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch } from "@/store/store";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  fetchShippingProfileByIdThunk,
  selectShippingProfileState,
  clearCurrentShippingProfile,
} from "@/store/features/shippingProfileSlice";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShippingRuleDto,
  ShippingRuleType,
  ShippingZoneDto,
  ShippingZoneType,
} from "@/types/dto/shippingProfileDto";
import {
  Truck,
  Plus,
  Edit2,
  Trash2,
  Globe,
  DollarSign,
  Layers,
  MapPin,
  Map,
} from "lucide-react";
import { ShippingProfileDeleteModal } from "./modals/ShippingProfileDeleteModal";
import { ShippingZoneModal } from "./modals/ShippingZoneModal";
import { ShippingZoneDeleteModal } from "./modals/ShippingZoneDeleteModal";
import { ShippingRuleModal } from "./modals/ShippingRuleModal";
import { ShippingRuleDeleteModal } from "./modals/ShippingRuleDeleteModal";
import { FormSkeleton } from "@/components/ui/skeleton";

interface ShippingProfileDetailsViewProps {
  profileId?: string;
}

const getZoneTypeBadge = (type: ShippingZoneType) => {
  switch (type) {
    case ShippingZoneType.PINCODE:
      return (
        <Badge variant="info" className="flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          <span>Pincode</span>
        </Badge>
      );
    case ShippingZoneType.CITY:
      return (
        <Badge variant="info" className="flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          <span>City</span>
        </Badge>
      );
    case ShippingZoneType.STATE:
      return (
        <Badge variant="secondary" className="flex items-center gap-1">
          <Map className="w-3 h-3" />
          <span>State</span>
        </Badge>
      );
    case ShippingZoneType.COUNTRY:
      return (
        <Badge variant="outline" className="flex items-center gap-1">
          <Globe className="w-3 h-3" />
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

const getRuleRangeText = (rule: ShippingRuleDto): string => {
  if (rule.type === ShippingRuleType.FLAT) {
    return "All orders";
  }
  const min = rule.minValue ?? 0;
  if (rule.type === ShippingRuleType.PRICE_BASED) {
    return rule.maxValue !== null
      ? `₹${min} – ₹${rule.maxValue}`
      : `₹${min} and above (∞)`;
  }
  if (rule.type === ShippingRuleType.WEIGHT_BASED) {
    return rule.maxValue !== null
      ? `${min} – ${rule.maxValue}`
      : `${min} and above (∞)`;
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
  } = useSelector(selectShippingProfileState);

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
  }, [storeId, profileId]);

  if (getStatus === "loading" && !currentProfile) {
    return (
      <div className="space-y-6 max-w-5xl">
        <FormSkeleton rows={4} />
      </div>
    );
  }

  if (!currentProfile) {
    return (
      <div className="text-center py-12 space-y-4">
        <p className="text-muted-foreground">Shipping profile not found.</p>
        <Button
          variant="outline"
          onClick={() => navigate("/settings/shipping")}
        >
          Back to Shipping Profiles
        </Button>
      </div>
    );
  }

  const profile = currentProfile;
  const totalZoneRules = profile.zones.reduce(
    (sum, z) => sum + (z.rules?.length || 0),
    0,
  );

  const renderRulesTable = (
    rules: ShippingRuleDto[],
    targetZone?: ShippingZoneDto,
  ) => {
    if (!rules || rules.length === 0) {
      return (
        <div className="text-center py-6 border border-dashed border-border rounded-lg text-sm text-muted-foreground">
          No rate rules defined yet.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider border-b border-border">
            <tr>
              <th className="py-2.5 px-3">Rule Name</th>
              <th className="py-2.5 px-3">Condition Type</th>
              <th className="py-2.5 px-3">Range / Bracket</th>
              <th className="py-2.5 px-3">Shipping Fee</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {rules.map((rule) => (
              <tr
                key={rule.id}
                className="hover:bg-muted/50 transition-colors"
              >
                <td className="py-2.5 px-3 font-medium text-foreground">
                  {rule.name}
                </td>
                <td className="py-2.5 px-3 font-medium text-foreground">
                  {getRuleTypeBadge(rule.type)}
                </td>
                <td className="py-2.5 px-3 text-foreground/80">
                  {getRuleRangeText(rule)}
                </td>
                <td className="py-2.5 px-3 font-semibold text-foreground">
                  {rule.rate === 0 ? (
                    <span className="text-success">FREE</span>
                  ) : (
                    `₹${rule.rate.toFixed(2)}`
                  )}
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      variant="outline"
                      className="p-1.5 text-muted-foreground hover:text-foreground"
                      tooltip="Edit Rule"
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
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="danger"
                      className="p-1.5"
                      tooltip="Delete Rule"
                      onClick={() => setDeleteRuleState({ open: true, rule })}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Profile Header Card */}
      <Card className="block space-y-5 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-foreground">
                  {profile.name}
                </h1>
                {profile.isDefault && <Badge variant="primary">Default</Badge>}
                <Badge variant={profile.isActive ? "success" : "outline"}>
                  {profile.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              {profile.description && (
                <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                  {profile.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              onClick={() => navigate(`/settings/shipping/${profile.id}/edit`)}
              className="flex items-center gap-1.5"
            >
              <Edit2 className="w-4 h-4" />
              <span>Edit Profile</span>
            </Button>
            <Button
              variant="danger"
              onClick={() => setIsDeleteProfileOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </Button>
          </div>
        </div>

        {/* Quick Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border">
          <div className="p-3.5 bg-muted/50 rounded-xl flex items-center gap-3">
            <div className="p-2 bg-info/10 text-info rounded-lg">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Delivery Zones
              </p>
              <p className="text-lg font-bold text-foreground">
                {profile.zones.length}
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-muted/50 rounded-xl flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Zone Specific Rules
              </p>
              <p className="text-lg font-bold text-foreground">
                {totalZoneRules}
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-muted/50 rounded-xl flex items-center gap-3">
            <div className="p-2 bg-success/10 text-success rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">
                Default Rate Rules
              </p>
              <p className="text-lg font-bold text-foreground">
                {profile.rules.length}
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-muted/50 rounded-xl flex items-center gap-3">
            <div className="p-2 bg-warning/10 text-warning rounded-lg">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Fallback Rate</p>
              <p className="text-lg font-bold text-foreground">
                ₹{profile.fallbackRate.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 1: General Rates */}
      <Card className="block space-y-5 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <DollarSign className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-base font-semibold">
                General Shipping Rates
              </h2>
              <p className="text-xs text-muted-foreground font-normal mt-0.5">
                Standard rates applied when an order destination does not match
                a specific zone or zone rate bracket
              </p>
            </div>
          </div>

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
            className="flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Rate Rule</span>
          </Button>
        </div>

        <div className="pt-2">{renderRulesTable(profile.rules)}</div>
      </Card>

      {/* Section 2: Delivery Zones */}
      <Card className="block space-y-5 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <Globe className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-base font-semibold">
                Delivery Zones & Zone Rates
              </h2>
              <p className="text-xs text-muted-foreground font-normal mt-0.5">
                Configure geographic zones by postal codes, state, or country
                with customized rate brackets
              </p>
            </div>
          </div>

          <Button
            onClick={() => setZoneModalState({ open: true, zone: null })}
            className="flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Delivery Zone</span>
          </Button>
        </div>

        <div className="pt-2">
          {profile.zones.length === 0 ? (
            <div className="text-center py-10 border border-dashed border-border rounded-xl space-y-2">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground/80">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground/80">
                  No Delivery Zones Added
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Add zones to target specific delivery postal codes, states, or
                  countries.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {profile.zones.map((zone) => (
                <div
                  key={zone.id}
                  className="p-4 bg-muted/50 rounded-xl border border-border space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground text-sm">
                        {zone.name}
                      </span>
                      {getZoneTypeBadge(zone.type)}
                      <span className="text-xs bg-card px-2 py-0.5 rounded border border-border text-muted-foreground font-mono">
                        Code: {zone.code}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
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
                        className="flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Rule</span>
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setZoneModalState({ open: true, zone })}
                        className="p-2"
                        tooltip="Edit Zone"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => setDeleteZoneState({ open: true, zone })}
                        className="p-2"
                        tooltip="Delete Zone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Zone Rules List */}
                  <div className="pt-2">
                    {renderRulesTable(zone.rules || [], zone)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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
