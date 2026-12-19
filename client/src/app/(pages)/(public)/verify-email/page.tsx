import React, { Suspense } from "react";
import { VerifyEmailComponent } from "@/components/modules/auth/VerifyEmailComponent";
import { PrimaryBox } from "@/components/ui/primary-box";
import { Loader } from "@/components/ui/loader";
import { AppLogoFull } from "@/components/ui/app-logo";
import { getParam, type SearchParams } from "@/utils/get-param";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const tokenStr = getParam(params, "token");

  return (
    <main className="flex flex-col items-center w-screen px-4 pt-10 md:pt-15 relative">
      <div className="mb-10">
        <AppLogoFull size={150} />
      </div>
      <Suspense
        fallback={
          <PrimaryBox className="max-w-md w-full mx-auto p-8 shadow-xl border-none text-center">
            <div className="flex flex-col items-center py-6">
              <Loader
                className="border-primary/15 border-t-primary mb-6"
                size={64}
                stroke={4}
              />
              <h2 className="text-2xl font-bold text-foreground mb-2">Loading</h2>
              <p className="text-muted-foreground">Preparing verification view...</p>
            </div>
          </PrimaryBox>
        }
      >
        <VerifyEmailComponent token={tokenStr} />
      </Suspense>
    </main>
  );
}
