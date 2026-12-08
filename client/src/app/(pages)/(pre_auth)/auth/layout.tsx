import type { Metadata } from "next";
import { AppLogo, AppLogoFull } from "@/components/ui/app-logo";
import { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "Account Access",
    template: "%s | EaseInv",
  },
  description:
    "Securely sign in to your EaseInv account or create a new one to manage billing and inventory.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex w-full font-sans bg-muted/50 sm:bg-card">
      {/* Left side - Visual branding */}
      <div className="hidden lg:flex w-1/2 bg-linear-to-br from-primary via-primary/90 to-foreground p-12 flex-col justify-between relative overflow-hidden">
        {/* Subtle background overlay overlays */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/30 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px]" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="rounded-xl bg-card p-2.5 shadow-xl">
            <div>
              <AppLogoFull size={200} />
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-lg mb-12">
          <h1 className="text-5xl font-bold text-primary-foreground mb-6 leading-[1.15] tracking-tight">
            Streamline your billing,
            <br />
            <span className="text-primary-foreground/60">
              scale your business.
            </span>
          </h1>
          <p className="text-lg text-primary-foreground/80 font-medium leading-relaxed max-w-md">
            Join thousands of professionals who effortlessly manage their
            inventory, invoices, clients, and revenue entirely in one place.
          </p>
        </div>

        {/* Minimal Footer for branding side */}
        <div className="relative z-10 text-primary-foreground/80 text-sm font-medium">
          &copy; {new Date().getFullYear()} EaseInv. All rights reserved.
        </div>
      </div>

      {/* Right side - Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
        <div className="w-full max-w-[440px]">
          {/* Mobile Logo and Title (only visible on small screens) */}
          <div className="flex flex-col items-center mb-10 lg:hidden text-center">
            <div className="bg-accent p-3 rounded-2xl mb-4">
              <AppLogo size={52} />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2 tracking-tight">
              Welcome to Ease<span className="text-primary">Inv</span>
            </h1>
            <p className="text-muted-foreground">
              Manage your billing and invoices with ease
            </p>
          </div>

          <div className="hidden lg:block mb-10">
            <h2 className="text-3xl font-bold text-foreground mb-2 tracking-tight">
              Get Started
            </h2>
            <p className="text-muted-foreground text-base">
              Securely login or create a new account to continue.
            </p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
