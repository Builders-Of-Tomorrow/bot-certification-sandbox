import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Upload, FileUp } from "lucide-react";

// Certification quarantine: no client-side uploads or imports.
export default function ImportLeadsDialog({ open, onOpenChange }) {
  const close = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import prospects from CSV</DialogTitle>
          <DialogDescription>
            CSV imports are disabled in the certification sandbox. No files will be uploaded or imported.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 px-4 py-8 text-center cursor-not-allowed opacity-60">
            <FileUp className="h-6 w-6 text-gold" />
            <span className="text-sm text-muted-foreground">CSV selection unavailable</span>
            <input type="file" accept=".csv,text/csv" className="hidden" disabled />
          </label>
          <p role="status" className="text-sm text-muted-foreground">Import unavailable while certification checks remain open.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>Close</Button>
            <Button disabled className="bot-gradient-gold text-black"><Upload className="mr-1.5 h-4 w-4" /> Import disabled</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}