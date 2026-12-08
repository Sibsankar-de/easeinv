import { Select } from "@/components/ui/select";
import currencies from "@/utils/currency-utils";
import { SelectType } from "@/types/SelectType";

export const CurrencySelector = ({ value, ...props }: SelectType) => {
  const options = currencies.map((e) => ({ key: e.code, value: e.code }));
  return (
    <Select
      {...props}
      value={value}
      defaultValue="INR"
      options={options}
      id="currency-selector"
      dropdownClass="max-h-64"
    />
  );
};
