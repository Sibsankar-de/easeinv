"use client";

import React, { createContext, useContext } from "react";
import { XIcon } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

const ModalContext = createContext<{
  open: boolean;
  onClose?: () => void;
}>({
  open: false,
  onClose: () => {},
});

export const useModalContext = () => useContext(ModalContext);

export type ModalProps = {
  children?: React.ReactNode;
  /** Classes for the modal body — controls width and inner spacing. */
  className?: string;
  onClose?: () => void;
  openState?: boolean;
  /** Usually a <ModalHeader />. */
  header?: React.ReactNode;
  /** Usually a <ModalFooter />. */
  footer?: React.ReactNode;
};

/**
 * Controlled modal built on shadcn `Dialog` (design.md §5.2).
 *
 *   <Modal openState={open} onClose={close} header={<ModalHeader title="…" />}>
 *     …
 *   </Modal>
 */
export const Modal = ({
  children,
  openState = false,
  className = "",
  header,
  footer,
  onClose,
}: ModalProps) => {
  return (
    <Dialog
      open={openState}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <ModalContext.Provider value={{ open: openState, onClose }}>
        <DialogContent
          showCloseButton={false}
          className={cn(
            "flex max-h-[calc(100dvh-2rem)] w-auto max-w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-4rem)]",
          )}
        >
          {header ?? <DialogTitle className="sr-only">Dialog</DialogTitle>}
          <div
            className={cn(
              "min-h-[5em] w-[90vw] max-w-full overflow-y-auto p-4 sm:p-5",
              className,
            )}
          >
            {children}
          </div>
          {footer}
        </DialogContent>
      </ModalContext.Provider>
    </Dialog>
  );
};

export const ModalHeader = ({
  title,
  subtitle,
  icon,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) => {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex shrink-0 items-start gap-3 border-b px-4 py-3.5 sm:px-5",
        className,
      )}
    >
      {icon && (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <DialogTitle className="text-base font-semibold leading-snug">
          {title}
        </DialogTitle>
        {subtitle && <DialogDescription>{subtitle}</DialogDescription>}
      </div>
      <DialogClose
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="-mt-0.5 -mr-1.5 text-muted-foreground"
          />
        }
      >
        <XIcon />
        <span className="sr-only">Close</span>
      </DialogClose>
    </div>
  );
};

/** Action row pinned to the bottom of a Modal: secondary left of primary. */
export const ModalFooter = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    data-slot="dialog-footer"
    className={cn(
      "flex shrink-0 flex-col-reverse gap-2 border-t bg-muted/40 px-4 py-3 sm:flex-row sm:justify-end sm:px-5",
      className,
    )}
  >
    {children}
  </div>
);
