import { useSelector } from "react-redux";
import { InputGroupText } from "@/components/ui/input-group";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { Input, InputType } from "@/components/ui/input";

/** Numeric amount field prefixed with the store's currency symbol. */
export const PriceInput = ({ ...props }: InputType) => {
  const {
    data: { currencySymbol },
  } = useSelector(selectCurrentStoreState);
  return (
    <Input
      {...props}
      type="number"
      inputMode="decimal"
      icon={<InputGroupText className="font-medium">{currencySymbol}</InputGroupText>}
    />
  );
};
