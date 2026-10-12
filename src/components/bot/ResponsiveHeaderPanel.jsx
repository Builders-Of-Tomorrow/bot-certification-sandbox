import React, { useEffect, useRef, useState, useId } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { X } from "lucide-react";
import { useCompactHeader } from "@/hooks/use-compact-header";

function useVisibleViewport() {
  const [bounds, setBounds] = useState({});
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => setBounds(viewport ? {
      "--bot-visible-height": viewport.height + "px",
      "--bot-visible-width": viewport.width + "px",
      "--bot-visible-top": Math.max(0, viewport.offsetTop) + "px",
      "--bot-visible-left": Math.max(0, viewport.offsetLeft) + "px",
    } : {});
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return bounds;
}

// Presentation only. Each caller retains its queries, permissions and actions.
/**
 * @param {{
 *   open: boolean,
 *   onOpenChange: (open: boolean) => void,
 *   trigger: React.ReactNode,
 *   title: string,
 *   description?: React.ReactNode,
 *   children: React.ReactNode,
 *   align?: "start" | "center" | "end",
 *   desktopWidth?: number,
 *   desktopDialog?: boolean
 * }} props
 */
export default function ResponsiveHeaderPanel({
  open, onOpenChange, trigger, title, description, children,
  align = "end", desktopWidth = 320, desktopDialog = false,
}) {
  const compact = useCompactHeader();
  const viewport = useVisibleViewport();
  const triggerRef = useRef(null);
  const panelId = useId();
  /** @type {React.CSSProperties & {"--bot-panel-width": string}} */
  const dialogStyle = { "--bot-panel-width": compact ? "420px" : "512px" };
  /** @type {React.CSSProperties & {"--bot-panel-width": string}} */
  const popoverStyle = { "--bot-panel-width": desktopWidth + "px" };
  useEffect(() => {
    const closeOtherPanel = (event) => { if (event.detail !== panelId) onOpenChange(false); };
    window.addEventListener("bot-header-panel-open", closeOtherPanel);
    return () => window.removeEventListener("bot-header-panel-open", closeOtherPanel);
  }, [panelId, onOpenChange]);
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent("bot-header-panel-open", { detail: panelId }));
  }, [open, panelId]);
  const restoreFocus = (event) => {
    event.preventDefault();
    triggerRef.current?.focus({ preventScroll: true });
  };
  const closeButton = (
    <button type="button" className="bot-overlay-close" aria-label={"Close " + title}>
      <X className="h-4 w-4" aria-hidden="true" /><span>Close</span>
    </button>
  );

  if (compact || desktopDialog) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Trigger asChild ref={triggerRef}>{trigger}</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="bot-header-backdrop" style={viewport}>
            <Dialog.Content
              className="bot-header-panel bot-header-dialog"
              style={dialogStyle}
              onCloseAutoFocus={restoreFocus}
            >
              <div className="bot-header-panel-head">
                <div className="bot-header-panel-heading">
                  <Dialog.Title className="bot-header-panel-title">{title}</Dialog.Title>
                  <Dialog.Close asChild>{closeButton}</Dialog.Close>
                </div>
                <Dialog.Description className={description ? "bot-header-panel-description" : "sr-only"}>
                  {description || title}
                </Dialog.Description>
              </div>
              <div className="bot-header-panel-body bot-scrollbar">{children}</div>
            </Dialog.Content>
          </Dialog.Overlay>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild ref={triggerRef}>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="bot-header-panel bot-header-popover"
          style={popoverStyle}
          side="bottom" align={align} sideOffset={8} collisionPadding={12}
          onCloseAutoFocus={restoreFocus}
          aria-label={title}
        >
          <div className="bot-header-panel-head">
            <div className="bot-header-panel-heading">
              <h2 className="bot-header-panel-title">{title}</h2>
              <Popover.Close asChild>{closeButton}</Popover.Close>
            </div>
            {description && <p className="bot-header-panel-description">{description}</p>}
          </div>
          <div className="bot-header-panel-body bot-scrollbar">{children}</div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
