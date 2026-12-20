import type { Metadata } from "next";
import { SignupForm } from "@/components/forms/SignupForm";
import Link from "next/link";
import { getParam, type SearchParams } from "@/utils/get-param";

export const metadata: Metadata = {
  title: "Sign Up",
  description:
    "Create your EaseInv account and start managing billing, inventory, and customers in one place.",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const redirect = getParam(await searchParams, "redirect");
  const loginLink = redirect
    ? `/auth/login?redirect=${encodeURIComponent(redirect)}`
    : "/auth/login";

  return (
    <>
      {/* Signup Form */}
      <SignupForm />

      {/* login Link */}
      <p className="text-center mt-6 text-muted-foreground">
        Already have an account?{" "}
        <Link href={loginLink} className="text-primary hover:text-primary/50">
          Login to continue!
        </Link>
      </p>
    </>
  );
}
