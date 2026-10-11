import React, { useState } from "react";
import PageHeader from "@/components/bot/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Copy, Check, MessageSquare, Code2, Terminal, RefreshCw, ShieldCheck, Plug } from "lucide-react";

export default function Connect() {
  const [copied, setCopied] = useState(false);
  const serverUrl = new URL("/api/mcp", window.location.origin).toString();

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable — user can still select the read-only field
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Integrations"
        title="Connect an AI Assistant"
        subtitle="Point ChatGPT, Claude, Cursor, or any MCP-compatible client at your BOT workspace. The assistant signs in as you and can only do what your app permissions allow."
      />

      {/* Server URL */}
      <section className="bot-card overflow-hidden">
        <header className="flex items-center gap-2 border-b border-white/10 px-5 py-4">
          <Plug className="h-4 w-4 text-gold" />
          <h2 className="font-heading text-sm font-semibold tracking-tight">MCP server URL</h2>
        </header>
        <div className="p-5 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              readOnly
              value={serverUrl}
              className="h-10 flex-1 rounded-md border border-border bg-background/60 px-3 font-mono text-xs text-foreground/90 outline-none"
              onFocus={(e) => e.target.select()}
            />
            <Button variant="outline" onClick={copyUrl} className="shrink-0">
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            This URL is unique to your app. Anyone you share it with can connect an assistant — they'll be asked to sign in with their own app account before any data is returned.
          </p>
        </div>
      </section>

      {/* Client instructions */}
      <section className="bot-card overflow-hidden">
        <header className="flex items-center gap-2 border-b border-white/10 px-5 py-4">
          <h2 className="font-heading text-sm font-semibold tracking-tight">Connect your client</h2>
        </header>
        <div className="p-5">
          <Tabs defaultValue="claude">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
              <TabsTrigger value="claude"><MessageSquare className="mr-1.5 h-3.5 w-3.5" />Claude</TabsTrigger>
              <TabsTrigger value="chatgpt"><MessageSquare className="mr-1.5 h-3.5 w-3.5" />ChatGPT</TabsTrigger>
              <TabsTrigger value="cursor"><Code2 className="mr-1.5 h-3.5 w-3.5" />Cursor</TabsTrigger>
              <TabsTrigger value="custom"><Terminal className="mr-1.5 h-3.5 w-3.5" />Custom</TabsTrigger>
            </TabsList>
            <TabsContent value="claude" className="mt-4">
              <Steps steps={[
                "Open Claude and go to your profile menu.",
                "Settings → Connectors → \"Add custom connector\".",
                "Name the connector (e.g. \"BOT Workspace\") and paste the server URL above.",
                "Click Add. Claude opens this app's consent page — sign in with your app account and approve.",
              ]} />
            </TabsContent>
            <TabsContent value="chatgpt" className="mt-4">
              <Steps steps={[
                "In ChatGPT, go to Apps and enable Developer mode (acknowledge the risk ChatGPT warns about).",
                "Click \"Create app\", name it, and paste the server URL above.",
                "Click Create, then enable the app from the chat composer before prompting it.",
                "ChatGPT opens this app's consent page — sign in with your app account and approve.",
              ]} />
            </TabsContent>
            <TabsContent value="cursor" className="mt-4">
              <Steps steps={[
                "In Cursor, go to Settings → Tools & Integrations → \"New MCP Server\".",
                "This opens mcp.json — add an entry whose \"url\" is the server URL above.",
                "Save the file and toggle the server on.",
                "Cursor opens this app's consent page — sign in with your app account and approve.",
              ]} />
            </TabsContent>
            <TabsContent value="custom" className="mt-4">
              <Steps steps={[
                "Copy the server URL above.",
                "Add it as a streamable HTTP MCP server in your client.",
                "A name and the URL is all most clients need.",
                "Reload the client. On first use it opens this app's consent page — sign in with your app account and approve.",
              ]} />
            </TabsContent>
          </Tabs>
        </div>
      </section>

      {/* Notes */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="bot-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <h3 className="font-heading text-sm font-semibold">You stay in control</h3>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Every assistant acts as you, through your own signed-in session. It can only read or change what your app role and permissions already allow — nothing more. Revoke access anytime from your AI client.
          </p>
        </div>
        <div className="bot-card p-4">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-gold" />
            <h3 className="font-heading text-sm font-semibold">Refresh after changes</h3>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Assistants cache the tool list. When we ship updates to this app, reconnect or refresh the connector in your client so it picks up the latest tools.
          </p>
        </div>
      </div>
    </div>
  );
}

function Steps({ steps }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/40 text-[11px] font-semibold text-gold">{i + 1}</span>
          <span className="pt-0.5 text-sm text-foreground/90">{s}</span>
        </li>
      ))}
    </ol>
  );
}