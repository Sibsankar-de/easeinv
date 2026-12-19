import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerAuthComponent } from "@/components/modules/customer-auth/CustomerAuthComponent";
import { PrimaryBox } from "@/components/ui/primary-box";
import { Loader } from "@/components/ui/loader";
import { getParam, type SearchParams } from "@/utils/get-param";

export const metadata: Metadata = {
  title: "Customer Sign In",
  description: "Sign in or register securely using a one-time email code.",
};

export default async function CustomerAuthPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const ticket = getParam(params, "ticket");
  const rawMode = getParam(params, "mode");
  const initialMode = rawMode === "signup" ? "signup" : "login";

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-12 bg-background">
      <Suspense
        fallback={
          <PrimaryBox className="max-w-md w-full mx-auto p-8 text-center">
            <div className="flex flex-col items-center py-6">
              <Loader
                className="border-primary/15 border-t-primary mb-4"
                size={40}
                stroke={3}
              />
              <p className="text-sm text-muted-foreground">Loading...</p>
            </div>
          </PrimaryBox>
        }
      >
        <CustomerAuthComponent ticket={ticket} initialMode={initialMode} />
      </Suspense>
    </main>
  );
}
