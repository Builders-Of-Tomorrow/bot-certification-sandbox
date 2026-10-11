import React, { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ShieldAlert, Loader2, Trash2 } from "lucide-react";

/**
 * AccountDeletionPanel — self-service account deletion REQUEST flow.
 *
 * The Base44 SDK exposes no self-service account deletion method, so this flow
 * submits a deletion request (backend function `requestAccountDeletion`) which
 * records the request and emails the user a confirmation. No data is removed
 * client-side; an admin processes the actual removal from the dashboard.
 *
 * Flow: Delete Account -> confirmation dialog -> type DELETE -> backend
 * request -> success toast -> logout. A failed request does NOT log the user
 * out and leaves the dialog in a recoverable state.
 */
export default function AccountDeletionPanel() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canConfirm = confirmText.trim() === "DELETE";

  const handleOpenChange = (next) => {
    // Prevent closing (X, overlay, Escape) while a request is in flight.
    if (submitting) return;
    setOpen(next);
    if (!next) setConfirmText("");
  };

  const handleConfirm = async () => {
    if (submitting || !canConfirm) return;
    if (!user || !user.email) {
      toast({
        title: "Cannot submit request",
        description: "No authenticated user found. Please reload and try again.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    try {
      await base44.functions.invoke("requestAccountDeletion", { email: user.email });
      toast({
        title: "Account deletion request submitted",
        description: "We sent a confirmation email and signed you out.",
      });
      setOpen(false);
      setConfirmText("");
      logout();
    } catch (err) {
      console.error("Account deletion request failed:", err);
      toast({
        title: "We couldn't submit your account deletion request. Please try again.",
        variant: "destructive",
      });
      // Keep the dialog open and re-enable controls so the user can retry.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bot-card border-white/10 p-5" aria-label="Account deletion">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-muted-foreground">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Account
          </p>
          <h2 className="font-heading text-sm font-semibold text-white">
            Account deletion
          </h2>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          Submit a request to permanently delete your account. We&rsquo;ll record
          the request, email you a confirmation{user?.email ? ` at ${user.email}` : ""},
          and sign you out. An admin processes the removal from the dashboard.
        </p>
      </div>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <Button
            variant="destructive"
            aria-label="Delete account"
            className="mt-4 w-full sm:w-auto"
          >
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Delete Account
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-1.5">
                <p>
                  This is serious and permanent. Your account deletion request will be
                  submitted and you will be signed out.
                </p>
                <p>
                  To confirm, type <strong className="text-foreground">DELETE</strong> in
                  the box below.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>

          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            aria-label="Type DELETE to confirm account deletion"
            placeholder="DELETE"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={submitting}
            className="h-11"
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
              aria-label="Cancel account deletion"
              disabled={submitting}
              className="h-11"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={!canConfirm || submitting}
              aria-label="Confirm account deletion request"
              className="h-11"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting request…
                </>
              ) : (
                "Delete Account"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </section>
  );
}