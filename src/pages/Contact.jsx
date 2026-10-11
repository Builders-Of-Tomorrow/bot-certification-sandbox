import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import PublicShell from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Mail } from "lucide-react";

const CONTACT_EMAIL = "contact@buildersoftomorrow.ca";

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`BOT contact from ${name || email}`);
    const body = encodeURIComponent(`${message}\n\nFrom: ${name}\nReply to: ${email}`);
    const gtag = typeof window !== 'undefined' ? /** @type {any} */ (window).gtag : null;
    if (gtag) {
      gtag('event', 'conversion', {
        send_to: 'AW-18468502173/KLIiCOjsxYEdEJ31u-ZE',
      });
    }
    base44.analytics.track({ eventName: "contact_form_submitted" });
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  return (
    <PublicShell>
      <article className="space-y-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">Contact</h1>
        <p className="text-base text-muted-foreground">
          Questions, partnerships, or support &mdash; reach the Builder of Tomorrow team.
        </p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 text-gold hover:underline"
        >
          <Mail className="h-4 w-4" /> {CONTACT_EMAIL}
        </a>
        <form onSubmit={handleSubmit} className="max-w-md space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea id="message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} required />
          </div>
          <Button type="submit" className="bot-gradient-gold text-black">Send message</Button>
        </form>
      </article>
    </PublicShell>
  );
}