import { ChevronDown, Clock3, Mail } from 'lucide-react';
import { Link } from 'react-router';

const supportEmail = 'trendfusion.support@gmail.com';

const faqs = [
  {
    question: 'How do I track my order?',
    answer: <>Go to <Link to="/orders" className="font-semibold text-primary hover:underline">My Orders</Link> in your account dashboard to view the latest status of your order.</>,
  },
  {
    question: 'Can I cancel my order?',
    answer: 'Orders can be cancelled before shipment. Once shipped, cancellation may not be available.',
  },
  {
    question: 'How do I contact support?',
    answer: <>Email us at <a href={`mailto:${supportEmail}`} className="font-semibold text-primary hover:underline">{supportEmail}</a> and our team will respond within 24–48 hours.</>,
  },
  {
    question: 'Is Cash On Delivery available?',
    answer: 'Yes. COD is available for eligible products and locations.',
  },
  {
    question: 'How can I become a seller?',
    answer: <>Use the <Link to="/seller/register" className="font-semibold text-primary hover:underline">Seller Registration page</Link>, complete verification, and wait for admin approval.</>,
  },
];

export function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-6xl py-2 sm:py-4">
      <section className="rounded-2xl border bg-card px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Customer support</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Contact Us</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          Need help with an order, product, seller account, or general inquiry?
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 items-center gap-3 rounded-xl bg-secondary/60 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background text-primary">
              <Mail size={18} aria-hidden="true"/>
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Support Email</p>
              <a href={`mailto:${supportEmail}`} className="break-all text-sm font-semibold text-primary hover:underline">{supportEmail}</a>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-secondary/60 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background text-primary">
              <Clock3 size={18} aria-hidden="true"/>
            </span>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Response Time</p>
              <p className="text-sm font-semibold text-foreground">Within 24–48 Hours</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8 sm:mt-10" aria-labelledby="faq-heading">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Help center</p>
          <h2 id="faq-heading" className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Frequently Asked Questions</h2>
        </div>
        <div className="overflow-hidden rounded-2xl border bg-card divide-y">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group px-4 sm:px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:text-base">
                <span>{question}</span>
                <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"/>
              </summary>
              <p className="pb-4 pr-7 text-sm leading-6 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
