import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import PublicLayout from "./(public)/layout";

export const metadata: Metadata = {
  title: "Page Not Found",
};

function NotFoundMessage() {
  return (
    <div className="py-24 sm:py-32">
      <div className="mx-auto max-w-md space-y-6 px-4 text-center">
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          404
        </p>
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Page Not Found
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The page you are looking for does not exist or is no longer available.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className={buttonVariants({ size: "lg" })}>
            <span>Continue Shopping</span>
            <ArrowRight className="size-4 ml-1.5" />
          </Link>
          <Link
            href="/cart"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            View Bag
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function NotFound() {
  return (
    <Suspense fallback={<NotFoundMessage />}>
      <PublicLayout>
        <NotFoundMessage />
      </PublicLayout>
    </Suspense>
  );
}
