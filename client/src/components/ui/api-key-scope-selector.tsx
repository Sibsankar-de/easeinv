import {
  categoryScope,
  collectionScope,
  customerScope,
  orderScope,
  productScope,
  shippingScope,
  storeScope,
} from "@/constants/apiKeyConstants";
import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export const apiKeyScopeData = [
  {
    key: "store",
    value: "Store scopes",
    subScopes: [{ key: storeScope.STORE_READ, isClientSideAllowed: true }],
  },
  {
    key: "orders",
    value: "Order scopes",
    subScopes: [
      { key: orderScope.ORDER_READ, isClientSideAllowed: false },
      { key: orderScope.ORDER_CREATE, isClientSideAllowed: true },
      { key: orderScope.COUPON_VALIDATE, isClientSideAllowed: true },
    ],
  },
  {
    key: "shipping",
    value: "Shipping scopes",
    subScopes: [
      { key: shippingScope.SHIPPING_READ, isClientSideAllowed: true },
    ],
  },
  {
    key: "products",
    value: "Product scopes",
    subScopes: [{ key: productScope.PRODUCT_READ, isClientSideAllowed: true }],
  },
  {
    key: "categories",
    value: "Category scopes",
    subScopes: [{ key: categoryScope.CATEGORY_READ, isClientSideAllowed: true }],
  },
  {
    key: "collections",
    value: "Collection scopes",
    subScopes: [
      { key: collectionScope.COLLECTION_READ, isClientSideAllowed: true },
    ],
  },
  {
    key: "customers",
    value: "Customer scopes",
    subScopes: [
      { key: customerScope.CUSTOMER_AUTH, isClientSideAllowed: false },
    ],
  },
];

export const getClientSideAllowedScopes = (scopes: string[]): string[] => {
  const allowedSubScopes = apiKeyScopeData
    .flatMap((p) => p.subScopes)
    .filter((s) => s.isClientSideAllowed)
    .map((s) => s.key);
  return scopes.filter((s) => allowedSubScopes.includes(s));
};

type ApiKeyScopeSelectorType = {
  selectedScopes: string[];
  disabled?: boolean;
  onSelect: (scopes: string[]) => void;
  allowClientRequest?: boolean;
};

export const ApiKeyScopeSelector = ({
  selectedScopes,
  disabled = false,
  onSelect,
  allowClientRequest = false,
}: ApiKeyScopeSelectorType) => {
  const [localSelections, setLocalSelections] =
    useState<string[]>(selectedScopes);

  useEffect(() => {
    setLocalSelections(selectedScopes);
  }, [selectedScopes]);

  const handleSubScopeSelect = (scope: string) => {
    if (disabled) return;
    const nextSelections = localSelections.includes(scope)
      ? localSelections.filter((s) => s !== scope)
      : [...localSelections, scope];

    setLocalSelections(nextSelections);
    onSelect(nextSelections);
  };

  const handleParentScopeSelect = (groupKey: string) => {
    const parentScopeData = apiKeyScopeData.find((s) => s.key === groupKey);
    if (!parentScopeData) return;

    const isGroupDisabled =
      disabled ||
      (allowClientRequest &&
        parentScopeData.subScopes.some((sub) => !sub.isClientSideAllowed));
    if (isGroupDisabled) return;

    const subScopes = parentScopeData.subScopes.map((s) => s.key);
    const allSelected = subScopes.every((s) => localSelections.includes(s));

    const nextSelections = allSelected
      ? localSelections.filter((s) => !subScopes.includes(s))
      : [
          ...localSelections,
          ...subScopes.filter((s) => !localSelections.includes(s)),
        ];

    setLocalSelections(nextSelections);
    onSelect(nextSelections);
  };

  return (
    <div className="w-full border border-border rounded-lg p-3 h-50 overflow-y-auto select-none">
      {apiKeyScopeData.map((scope, index) => {
        const isParentDisabled =
          disabled ||
          (allowClientRequest &&
            scope.subScopes.some((sub) => !sub.isClientSideAllowed));
        const allSubScopesSelected = scope.subScopes.every((sub) =>
          localSelections.includes(sub.key),
        );
        return (
          <div key={index} className="mb-3">
            <label
              htmlFor={scope.key}
              className="flex items-center gap-2 my-1 font-medium cursor-pointer"
            >
              <Checkbox
                id={scope.key}
                checked={allSubScopesSelected}
                disabled={isParentDisabled}
                onCheckedChange={() => handleParentScopeSelect(scope.key)}
              />
              <p className={isParentDisabled ? "text-muted-foreground/80" : ""}>
                {scope.value}
              </p>
            </label>
            <ul className="px-4">
              {scope.subScopes.map((subScope, index2) => {
                const isSubScopeDisabled =
                  disabled ||
                  (allowClientRequest && !subScope.isClientSideAllowed);
                return (
                  <li key={index2} className="my-1 text-muted-foreground">
                    <label
                      htmlFor={subScope.key}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <Checkbox
                        id={subScope.key}
                        checked={localSelections.includes(subScope.key)}
                        disabled={isSubScopeDisabled}
                        onCheckedChange={() => handleSubScopeSelect(subScope.key)}
                      />
                      <p className={isSubScopeDisabled ? "text-muted-foreground/80" : ""}>
                        {subScope.key}
                      </p>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
};
