import { ChartNoAxesCombined, MousePointerClick, ShoppingBag } from "lucide-react";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";

/** Planned stat pages. Each becomes a link once its page exists. */
const STAT_PAGES = [
  {
    title: "Traffic",
    description: "Visitors and where they come from",
    icon: ChartNoAxesCombined,
  },
  {
    title: "Sales",
    description: "Orders and revenue from your online store",
    icon: ShoppingBag,
  },
  {
    title: "Behaviour",
    description: "What visitors view, search for and add to cart",
    icon: MousePointerClick,
  },
];

export function StoreStats() {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">Statistics</h2>
        <p className="text-sm text-muted-foreground">Coming soon</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {STAT_PAGES.map(({ title, description, icon: Icon }) => (
          <Item key={title} variant="outline" className="bg-card p-4">
            <ItemMedia variant="icon" className="text-muted-foreground">
              <Icon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{title}</ItemTitle>
              <ItemDescription>{description}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </div>
    </section>
  );
}
