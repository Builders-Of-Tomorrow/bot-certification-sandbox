import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { BookOpen, Copy, Search } from "lucide-react";
import playbookMarkdown from "../../content/botSalesPlaybook.md?raw";

// One static training source. This component does not load client data, write
// lead stages, send messages, call AI or alter the workspace's access rules.
const SECTIONS = playbookMarkdown.trim().split(/\n(?=## )/).map((text, index) => {
  const [heading, ...body] = text.split("\n");
  return {
    id: `playbook-section-${index}`,
    title: heading.replace(/^#{1,2}\s+/, ""),
    body: body.join("\n").trim(),
    text,
  };
});

const MARKDOWN_COMPONENTS = {
  p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-2 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-2 pl-5">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-gold/60 pl-4 text-foreground">{children}</blockquote>,
};

export default function SalesMaterialsTab() {
  const [search, setSearch] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const sections = useMemo(
    () => SECTIONS.filter((section) => section.text.toLocaleLowerCase().includes(query)),
    [query],
  );

  const copy = async (text, label) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} copied.`);
    } catch {
      setCopyStatus("Copy is unavailable in this browser. Expand the section, then select its text to copy it manually.");
    }
  };

  return (
    <section aria-labelledby="sales-playbook-title" className="mx-auto max-w-4xl space-y-4">
      <div className="bot-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">Sales materials</p>
            <h1 id="sales-playbook-title" className="flex items-center gap-2 font-heading text-xl font-semibold">
              <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0 text-gold" />
              BOT Closer Playbook
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Version 1.0 · 25 September 2026 · Internal training draft</p>
          </div>
          <button
            type="button"
            onClick={() => copy(playbookMarkdown, "Full playbook")}
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-gold/40 px-3 py-2 text-sm font-medium text-gold hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <Copy aria-hidden="true" className="h-4 w-4" /> Copy playbook
          </button>
        </div>
        <p className="mt-4 text-sm leading-relaxed">
          <strong>Assigned → First Contact → Discovery → Demo → Proposal → Negotiation → Won / Lost</strong>
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Nurture is a separate path. This guide does not change existing lead records or certify the pipeline migration, approved pricing or live closer access.</p>
      </div>

      <div className="space-y-2">
        <label htmlFor="sales-playbook-search" className="text-sm font-medium">Find a stage, script, objection or checklist</label>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
          <input
            id="sales-playbook-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search the playbook"
            className="min-h-[44px] w-full rounded-md border border-border bg-background py-2 pl-10 pr-3 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          />
        </div>
        <p className="text-xs text-muted-foreground" role="status">{sections.length} of {SECTIONS.length} sections</p>
      </div>

      <p className="min-h-5 text-sm text-gold" aria-live="polite" aria-atomic="true">{copyStatus}</p>

      {sections.length === 0 ? (
        <div className="bot-card p-5 text-sm text-muted-foreground">No matching sections. Try a stage name such as Discovery or a topic such as pricing.</div>
      ) : sections.map((section) => (
        <details key={section.id} className="bot-card" open={Boolean(query) || section.id === "playbook-section-0"}>
          <summary className="min-h-[44px] cursor-pointer rounded-md px-4 py-3 text-sm font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
            {section.title}
          </summary>
          <div className="border-t border-border px-4 pb-4 text-sm text-muted-foreground sm:px-5">
            <ReactMarkdown components={MARKDOWN_COMPONENTS}>{section.body}</ReactMarkdown>
            <button
              type="button"
              onClick={() => copy(section.text, section.title)}
              aria-label={`Copy ${section.title}`}
              className="mt-2 flex min-h-[44px] items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-gold hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <Copy aria-hidden="true" className="h-4 w-4" /> Copy section
            </button>
          </div>
        </details>
      ))}
    </section>
  );
}