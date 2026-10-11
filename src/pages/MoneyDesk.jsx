import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import SectionCard from "@/components/bot/SectionCard";
import StatTile from "@/components/bot/StatTile";
import StatusBadge from "@/components/bot/StatusBadge";
import { DollarSign, FileText, Receipt, PiggyBank, Plus, AlertTriangle, CheckCircle2, ArrowLeft } from "lucide-react";
import { useModuleEnabled } from "@/lib/useModuleEnabled";
import DisabledModuleNotice from "@/components/bot/DisabledModuleNotice";
import ResponsiveSelect from "@/components/ui/responsive-select";

const money = (value) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value || 0));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (date, days) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export default function MoneyDesk() {
  const [profile, setProfile] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invoiceForm, setInvoiceForm] = useState({ customer_name: "", customer_email: "", description: "", subtotal: "", tax_rate: "13", due_date: addDays(today(), 14) });
  const [expenseForm, setExpenseForm] = useState({ vendor: "", category: "parts", description: "", subtotal: "", tax_amount: "", total: "", date: today() });
  const enabled = useModuleEnabled("money_desk");

  const load = async () => {
    try {
      setLoading(true);
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) return;
      const [i, e] = await Promise.all([
        base44.entities.Invoice.filter({ business_profile_id: p.id, is_sample: false }, "-issue_date", 250),
        base44.entities.Expense.filter({ business_profile_id: p.id, is_sample: false }, "-date", 250)
      ]);
      setInvoices(i || []);
      setExpenses(e || []);
    } catch (err) {
      setError(err?.message || "Could not load the Money Desk.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const currentYear = String(new Date().getFullYear());
  const ytdInvoices = useMemo(() => invoices.filter((x) => String(x.issue_date || "").startsWith(currentYear) && x.status !== "void"), [invoices, currentYear]);
  const ytdExpenses = useMemo(() => expenses.filter((x) => String(x.date || "").startsWith(currentYear)), [expenses, currentYear]);
  const revenue = ytdInvoices.reduce((sum, x) => sum + Number(x.subtotal || 0), 0);
  const salesTaxCollected = ytdInvoices.reduce((sum, x) => sum + Number(x.tax_amount || 0), 0);
  const expenseTotal = ytdExpenses.reduce((sum, x) => sum + Number(x.subtotal || x.total || 0), 0);
  const inputTaxCredits = ytdExpenses.reduce((sum, x) => sum + Number(x.tax_amount || 0), 0);
  const netIncome = Math.max(0, revenue - expenseTotal);
  const hstEstimate = Math.max(0, salesTaxCollected - inputTaxCredits);
  const taxReserve = netIncome * 0.20;
  const outstanding = invoices.filter((x) => !["paid", "void"].includes(x.status)).reduce((sum, x) => sum + Math.max(0, Number(x.total || 0) - Number(x.amount_paid || 0)), 0);
  const overdue = invoices.filter((x) => !["paid", "void"].includes(x.status) && x.due_date && x.due_date < today());

  const createInvoice = async (event) => {
    event.preventDefault();
    if (!enabled || !profile?.id || !invoiceForm.customer_name || !invoiceForm.subtotal) return;
    try {
      setSaving(true);
      setError("");
      const subtotal = Number(invoiceForm.subtotal || 0);
      const taxRate = Number(invoiceForm.tax_rate || 0);
      const taxAmount = +(subtotal * (taxRate / 100)).toFixed(2);
      const total = +(subtotal + taxAmount).toFixed(2);
      await base44.entities.Invoice.create({
        business_profile_id: profile.id,
        invoice_number: `INV-${Date.now().toString().slice(-7)}`,
        customer_name: invoiceForm.customer_name.trim(),
        customer_email: invoiceForm.customer_email.trim(),
        description: invoiceForm.description.trim(),
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total,
        amount_paid: 0,
        issue_date: today(),
        due_date: invoiceForm.due_date,
        status: "draft",
        follow_up_sent: false,
        is_sample: false
      });
      setInvoiceForm({ customer_name: "", customer_email: "", description: "", subtotal: "", tax_rate: "13", due_date: addDays(today(), 14) });
      await load();
    } catch (err) {
      setError(err?.message || "Could not create invoice.");
    } finally { setSaving(false); }
  };

  const createExpense = async (event) => {
    event.preventDefault();
    if (!enabled || !profile?.id || !expenseForm.vendor || !expenseForm.total) return;
    try {
      setSaving(true);
      setError("");
      await base44.entities.Expense.create({
        business_profile_id: profile.id,
        date: expenseForm.date,
        vendor: expenseForm.vendor.trim(),
        category: expenseForm.category,
        description: expenseForm.description.trim(),
        subtotal: Number(expenseForm.subtotal || 0),
        tax_amount: Number(expenseForm.tax_amount || 0),
        total: Number(expenseForm.total || 0),
        deductible: true,
        is_sample: false
      });
      setExpenseForm({ vendor: "", category: "parts", description: "", subtotal: "", tax_amount: "", total: "", date: today() });
      await load();
    } catch (err) {
      setError(err?.message || "Could not save expense.");
    } finally { setSaving(false); }
  };

  const markPaid = async (invoice) => {
    try {
      setSaving(true);
      await base44.entities.Invoice.update(invoice.id, { status: "paid", amount_paid: Number(invoice.total || 0), paid_date: today() });
      await load();
    } catch (err) { setError(err?.message || "Could not mark invoice paid."); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">{profile?.business_name || "Workspace"} · Money Desk</p>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold sm:text-3xl">Invoicing, expenses & tax-ready numbers</h1>
          <p className="mt-2 text-sm text-muted-foreground">Keep this business's money records in one place and surface what needs attention before it becomes a problem.</p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-white/5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Control Center
        </Link>
      </div>
      {!enabled && <DisabledModuleNotice moduleId="money_desk" />}

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Outstanding invoices" value={money(outstanding)} sub={`${overdue.length} overdue`} icon={FileText} accent={overdue.length > 0} />
        <StatTile label="YTD sales before tax" value={money(revenue)} sub="invoice subtotal" icon={DollarSign} />
        <StatTile label="Estimated HST balance" value={money(hstEstimate)} sub="collected minus recorded input tax" icon={Receipt} />
        <StatTile label="Suggested tax reserve" value={money(taxReserve)} sub="20% planning estimate" icon={PiggyBank} accent />
      </div>

      {overdue.length > 0 && (
        <SectionCard title="Needs attention" description="Invoices past their due date that are not marked paid.">
          <div className="space-y-2">
            {overdue.slice(0, 5).map((invoice) => (
              <div key={invoice.id} className="flex flex-col gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-medium">{invoice.customer_name} · {invoice.invoice_number}</p><p className="text-xs text-muted-foreground">Due {invoice.due_date} · {money(Number(invoice.total || 0) - Number(invoice.amount_paid || 0))} outstanding</p></div>
                <button disabled={saving} onClick={() => markPaid(invoice)} className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-white/15 px-3 text-xs font-medium hover:bg-white/5"><CheckCircle2 className="h-4 w-4" />Mark paid</button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Create invoice" description="Fast invoice capture for repair and service work.">
          <form onSubmit={createInvoice} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={invoiceForm.customer_name} onChange={(e) => setInvoiceForm({ ...invoiceForm, customer_name: e.target.value })} placeholder="Customer name" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input type="email" value={invoiceForm.customer_email} onChange={(e) => setInvoiceForm({ ...invoiceForm, customer_email: e.target.value })} placeholder="Customer email" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
            </div>
            <input value={invoiceForm.description} onChange={(e) => setInvoiceForm({ ...invoiceForm, description: e.target.value })} placeholder="Work performed / vehicle" className="min-h-[44px] w-full rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
            <div className="grid grid-cols-3 gap-3">
              <input required type="number" min="0" step="0.01" value={invoiceForm.subtotal} onChange={(e) => setInvoiceForm({ ...invoiceForm, subtotal: e.target.value })} placeholder="Subtotal" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input type="number" min="0" step="0.01" value={invoiceForm.tax_rate} onChange={(e) => setInvoiceForm({ ...invoiceForm, tax_rate: e.target.value })} placeholder="Tax %" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input type="date" value={invoiceForm.due_date} onChange={(e) => setInvoiceForm({ ...invoiceForm, due_date: e.target.value })} className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
            </div>
            <button disabled={saving || !enabled} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bot-gradient-gold px-4 text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-4 w-4" />Create draft invoice</button>
          </form>
        </SectionCard>

        <SectionCard title="Record expense" description="Capture parts, fuel, tools and other shop costs for cleaner books.">
          <form onSubmit={createExpense} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={expenseForm.vendor} onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })} placeholder="Vendor" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <ResponsiveSelect value={expenseForm.category} onChange={(v) => setExpenseForm({ ...expenseForm, category: v })} options={['parts','fuel','tools','shop_supplies','subcontractor','insurance','rent','utilities','advertising','office','meals','vehicle','professional_fees','taxes','other'].map((x) => ({ value: x, label: x.replace(/_/g, ' ') }))} title="Expense category" />
            </div>
            <input value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="What was purchased?" className="min-h-[44px] w-full rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <input type="number" min="0" step="0.01" value={expenseForm.subtotal} onChange={(e) => setExpenseForm({ ...expenseForm, subtotal: e.target.value })} placeholder="Before tax" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input type="number" min="0" step="0.01" value={expenseForm.tax_amount} onChange={(e) => setExpenseForm({ ...expenseForm, tax_amount: e.target.value })} placeholder="Tax" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input required type="number" min="0" step="0.01" value={expenseForm.total} onChange={(e) => setExpenseForm({ ...expenseForm, total: e.target.value })} placeholder="Total" className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
              <input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} className="min-h-[44px] rounded-lg border border-white/10 bg-white/5 px-3 text-base md:text-sm" />
            </div>
            <button disabled={saving || !enabled} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-4 text-sm font-semibold text-gold disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-4 w-4" />Save expense</button>
          </form>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Recent invoices" description="Draft, sent, paid and overdue invoices.">
          <div className="space-y-2">
            {invoices.length ? invoices.slice(0, 8).map((invoice) => (
              <div key={invoice.id} className="flex items-center justify-between gap-3 border-b border-white/5 py-3 last:border-0">
                <div className="min-w-0"><p className="truncate text-sm font-medium">{invoice.customer_name}</p><p className="text-xs text-muted-foreground">{invoice.invoice_number} · due {invoice.due_date || '—'}</p></div>
                <div className="text-right"><p className="text-sm font-semibold">{money(invoice.total)}</p><StatusBadge tone={invoice.status === 'paid' ? 'green' : invoice.status === 'overdue' ? 'red' : 'amber'}>{invoice.status}</StatusBadge></div>
              </div>
            )) : <p className="py-6 text-center text-sm text-muted-foreground">No invoices yet.</p>}
          </div>
        </SectionCard>

        <SectionCard title="Tax-ready snapshot" description="Planning aid only — verify filing obligations and tax amounts with a qualified tax professional.">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2"><span>Sales before tax</span><strong>{money(revenue)}</strong></div>
            <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2"><span>Recorded expenses before tax</span><strong>{money(expenseTotal)}</strong></div>
            <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2"><span>Estimated net income</span><strong>{money(netIncome)}</strong></div>
            <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2"><span>Sales tax collected</span><strong>{money(salesTaxCollected)}</strong></div>
            <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2"><span>Recorded input tax</span><strong>{money(inputTaxCredits)}</strong></div>
            <div className="flex justify-between rounded-lg border border-gold/20 bg-gold/5 px-3 py-2"><span>Suggested combined reserve view</span><strong className="text-gold">{money(hstEstimate + taxReserve)}</strong></div>
            <div className="flex gap-2 rounded-lg border border-white/10 p-3 text-xs text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>The 20% income-tax reserve is a configurable planning estimate, not a tax calculation or filing advice. Actual obligations depend on the business structure and tax situation.</span></div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}