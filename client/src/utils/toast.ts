"use client";

import type { ReactNode } from "react";
import { toast as toastManager } from "@/components/ui/toast";

/**
 * App-wide toast API built on the shadcn/ui Toast (Base UI toast manager).
 *
 *   toast.success("Saved")
 *   toast.error("Something went wrong", { description: "Try again" })
 *   toast.promise(save(), { loading: "Saving…", success: "Saved", error: "Failed" })
 *
 * Toasts are rendered by <Toaster /> in `app/toastProvider.tsx`.
 */

type ToastType = "success" | "error" | "warning" | "info" | "loading";

export interface ToastOptions {
  /** Secondary line under the title. */
  description?: ReactNode;
  /** Auto-dismiss delay in ms. `0` keeps the toast open. */
  duration?: number;
  /** Re-use an id to update an existing toast in place. */
  id?: string;
  /** Optional action button rendered on the toast. */
  action?: { label: string; onClick: () => void };
}

const DEFAULT_DURATION: Record<ToastType | "default", number> = {
  default: 3000,
  success: 3000,
  info: 3500,
  warning: 4000,
  error: 4500,
  loading: 0,
};

const show = (
  message: ReactNode,
  type: ToastType | undefined,
  options: ToastOptions = {},
): string => {
  const payload = {
    title: message,
    description: options.description,
    type,
    timeout: options.duration ?? DEFAULT_DURATION[type ?? "default"],
    actionProps: options.action
      ? { children: options.action.label, onClick: options.action.onClick }
      : undefined,
  };

  if (options.id) {
    toastManager.update(options.id, payload);
    return options.id;
  }
  return toastManager.add(payload);
};

type PromiseMessages<T> = {
  loading: ReactNode;
  success: ReactNode | ((value: T) => ReactNode);
  error: ReactNode | ((error: unknown) => ReactNode);
};

const base = (message: ReactNode, options?: ToastOptions) =>
  show(message, undefined, options);

export const toast = Object.assign(base, {
  success: (message: ReactNode, options?: ToastOptions) =>
    show(message, "success", options),
  error: (message: ReactNode, options?: ToastOptions) =>
    show(message, "error", options),
  warning: (message: ReactNode, options?: ToastOptions) =>
    show(message, "warning", options),
  /** Alias of `warning` kept for existing call sites. */
  warn: (message: ReactNode, options?: ToastOptions) =>
    show(message, "warning", options),
  info: (message: ReactNode, options?: ToastOptions) =>
    show(message, "info", options),
  loading: (message: ReactNode, options?: ToastOptions) =>
    show(message, "loading", options),
  dismiss: (id?: string) => {
    if (id) toastManager.close(id);
  },
  promise: async <T>(
    promise: Promise<T>,
    messages: PromiseMessages<T>,
    options?: ToastOptions,
  ): Promise<T> => {
    const id = show(messages.loading, "loading", options);
    try {
      const value = await promise;
      const msg =
        typeof messages.success === "function"
          ? (messages.success as (v: T) => ReactNode)(value)
          : messages.success;
      show(msg, "success", { ...options, id });
      return value;
    } catch (err) {
      const msg =
        typeof messages.error === "function"
          ? (messages.error as (e: unknown) => ReactNode)(err)
          : messages.error;
      show(msg, "error", { ...options, id });
      throw err;
    }
  },
});

export default toast;
