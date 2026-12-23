"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { Mail, ArrowRight, ShieldCheck, LogOut, AlertCircle, UserCheck } from "lucide-react";

interface SessionPayload {
  authenticated: boolean;
  customer: {
    id: string;
    name: string;
    email: string;
  } | null;
  expiresAt: string | null;
}

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/";
  const errorParam = searchParams.get("error");

  const [session, setSession] = React.useState<SessionPayload | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SessionPayload | null) => {
        if (!active) return;
        setSession(data);
      })
      .catch(() => {
        if (!active) return;
        setSession({ authenticated: false, customer: null, expiresAt: null });
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setSession({ authenticated: false, customer: null, expiresAt: null });
      toast.success("Signed out successfully");
      router.refresh();
    } catch {
      toast.error("Failed to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  const loginHref = `/api/auth/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <Card className="w-full max-w-md border-border/80 shadow-md">
      <CardHeader className="space-y-1.5 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand mb-2">
          {session?.authenticated ? (
            <UserCheck className="size-5" />
          ) : (
            <Mail className="size-5" />
          )}
        </div>
        <CardTitle className="text-xl font-bold tracking-tight">
          {session?.authenticated ? "Account Signed In" : "Sign In or Create Account"}
        </CardTitle>
        <CardDescription className="text-xs">
          {session?.authenticated
            ? `You are signed in as ${session.customer?.email ?? session.customer?.name}.`
            : "Continue securely using passwordless email OTP verification."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorParam && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription className="text-xs">{errorParam}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <p className="text-center text-xs text-muted-foreground py-4">
            Checking session...
          </p>
        ) : session?.authenticated ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-xs space-y-1">
              <p className="font-semibold text-foreground">{session.customer?.name}</p>
              <p className="text-muted-foreground">{session.customer?.email}</p>
            </div>
            <Link
              href={nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/"}
              className={buttonVariants({ className: "w-full h-10 font-semibold gap-2" })}
            >
              <span>Continue Shopping</span>
              <ArrowRight className="size-4" />
            </Link>
            <Button
              type="button"
              variant="outline"
              disabled={isSigningOut}
              onClick={handleSignOut}
              className="w-full h-10 gap-2"
            >
              <LogOut className="size-4" />
              <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <a
              href={loginHref}
              className={buttonVariants({ className: "w-full h-10 font-semibold gap-2" })}
            >
              <span>Continue with Email OTP</span>
              <ArrowRight className="size-4" />
            </a>
            <p className="text-center text-[11px] text-muted-foreground leading-relaxed">
              You will be redirected to verify your email with a one-time code and returned to this store automatically.
            </p>
          </div>
        )}
      </CardContent>

      <CardFooter className="pt-2 border-t border-border/50 justify-center">
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-600" />
          <span>Passwordless OTP Authentication</span>
        </div>
      </CardFooter>
    </Card>
  );
}

export default function SignInPage() {
  return (
    <React.Suspense
      fallback={
        <Card className="w-full max-w-md border-border/80 shadow-md">
          <CardContent className="py-10 text-center text-xs text-muted-foreground">
            Loading sign-in...
          </CardContent>
        </Card>
      }
    >
      <SignInContent />
    </React.Suspense>
  );
}
