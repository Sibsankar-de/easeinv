"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/context/cart-context";
import type { ProductCollectionDTO } from "@/types";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CountrySelector } from "@/components/common/country-selector";
import { ShoppingBag, User, Menu, ArrowRight, LogOut } from "lucide-react";

interface StoreHeaderProps {
  storeName?: string;
  announcementText?: string;
  collections?: ProductCollectionDTO[];
}

export function StoreHeader({
  storeName = "[STORE_NAME]",
  announcementText = "[STORE_ANNOUNCEMENT_TEXT]",
  collections = [],
}: StoreHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount } = useCart();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [customerName, setCustomerName] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; customer?: { name?: string } | null } | null) => {
        if (!active) return;
        setCustomerName(data?.authenticated ? data.customer?.name ?? "Account" : null);
      })
      .catch(() => {
        if (!active) return;
        setCustomerName(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCustomerName(null);
    setMobileOpen(false);
    router.refresh();
  };

  const brandInitial = storeName.startsWith("[") ? "S" : storeName.charAt(0).toUpperCase();

  const navLinks = [
    { label: "All Catalog", href: "/" },
    ...collections.slice(0, 4).map((collection) => ({
      label: collection.name,
      href: `/collection/${collection.slug}`,
    })),
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur-md">
      {/* Top Editorial Announcement Bar */}
      <div className="border-b border-border/40 bg-muted/30 px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        <span>{announcementText}</span>
      </div>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Nav & Brand Logo */}
        <div className="flex items-center gap-4 sm:gap-8">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: "md:hidden",
              })}
            >
              <Menu className="size-5" />
              <span className="sr-only">Toggle navigation menu</span>
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] sm:w-[360px] p-6">
              <SheetHeader className="text-left mb-6">
                <SheetTitle className="text-lg font-bold tracking-tight flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded bg-brand text-brand-foreground text-xs font-semibold">
                    {brandInitial}
                  </span>
                  {storeName}
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-3">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between py-2 text-sm font-medium transition-colors ${
                      pathname === link.href ? "text-foreground font-semibold" : "text-muted-foreground"
                    }`}
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="size-4 opacity-50" />
                  </Link>
                ))}
                <div className="pt-4 mt-4 border-t border-border space-y-3">
                  <CountrySelector fullWidth />
                  {customerName ? (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 text-sm font-medium text-muted-foreground py-2"
                    >
                      <LogOut className="size-4" />
                      <span>Sign Out ({customerName})</span>
                    </button>
                  ) : (
                    <Link
                      href="/sign-in"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 text-sm font-medium text-muted-foreground py-2"
                    >
                      <User className="size-4" />
                      <span>Customer Sign In</span>
                    </Link>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>

          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-md bg-brand text-brand-foreground text-xs font-semibold tracking-wider">
              {brandInitial}
            </span>
            <span className="font-semibold text-foreground">{storeName}</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`transition-colors hover:text-foreground ${
                    isActive ? "text-foreground font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <CountrySelector />
          </div>
          {customerName ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
            >
              <LogOut className="size-3.5" />
              <span className="max-w-[120px] truncate">{customerName}</span>
            </button>
          ) : (
            <Link
              href="/sign-in"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
            >
              <User className="size-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          <Link href="/cart">
            <Button variant="outline" size="sm" className="relative gap-2 h-9 px-3">
              <ShoppingBag className="size-4" />
              <span className="text-xs font-medium">Bag</span>
              {itemCount > 0 && (
                <Badge className="size-5 p-0 flex items-center justify-center rounded-full bg-brand text-brand-foreground text-[10px] font-bold">
                  {itemCount}
                </Badge>
              )}
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
