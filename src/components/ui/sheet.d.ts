import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

export const Sheet: typeof DialogPrimitive.Root;
export const SheetPortal: typeof DialogPrimitive.Portal;
export const SheetTrigger: typeof DialogPrimitive.Trigger;
export const SheetClose: typeof DialogPrimitive.Close;

type SheetOverlayProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>;
export const SheetOverlay: React.ForwardRefExoticComponent<
  SheetOverlayProps & React.RefAttributes<React.ElementRef<typeof DialogPrimitive.Overlay>>
>;

type SheetContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  side?: "top" | "bottom" | "left" | "right";
};
export const SheetContent: React.ForwardRefExoticComponent<
  SheetContentProps & React.RefAttributes<React.ElementRef<typeof DialogPrimitive.Content>>
>;

export const SheetHeader: React.FC<React.HTMLAttributes<HTMLDivElement>>;
export const SheetFooter: React.FC<React.HTMLAttributes<HTMLDivElement>>;

type SheetTitleProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>;
export const SheetTitle: React.ForwardRefExoticComponent<
  SheetTitleProps & React.RefAttributes<React.ElementRef<typeof DialogPrimitive.Title>>
>;

type SheetDescriptionProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>;
export const SheetDescription: React.ForwardRefExoticComponent<
  SheetDescriptionProps & React.RefAttributes<React.ElementRef<typeof DialogPrimitive.Description>>
>;
