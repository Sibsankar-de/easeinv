import type { Metadata } from "next";
import { LoginForm } from "@/components/forms/LoginForm";
import Link from "next/link";
import { getParam, type SearchParams } from "@/utils/get-param";

export const metadata: Metadata = {
  title: "Login",
  description:
    "Login to your EaseInv account to manage invoices, inventory, customers, and store operations.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const redirect = getParam(await searchParams, "redirect");
  const signupLink = redirect
    ? `/auth/signup?redirect=${encodeURIComponent(redirect)}`
    : "/auth/signup";

  return (
    <>
      {/* Login Form */}
      <LoginForm />

      {/* Sign Up Link */}
      <p className="text-center mt-6 text-muted-foreground">
        Don't have an account?{" "}
        <Link href={signupLink} className="text-primary hover:text-primary/50">
          Sign up for free
        </Link>
      </p>
    </>
  );
}
