import { Link } from 'react-router';

const faqs = [
  {
    question: 'How do I find a product?',
    answer: 'Use the search bar to look for styles or brands, or browse by department and use the product filters to narrow your options.',
  },
  {
    question: 'How can I check my order status?',
    answer: <>Sign in and open <Link to="/orders" className="font-semibold text-primary hover:underline">My Orders</Link> to view the latest status and details for your purchases.</>,
  },
  {
    question: 'Can I cancel or return an order?',
    answer: 'Cancellation and return options depend on the order status and the applicable seller or marketplace policy. Check your order details or contact support for help with a specific purchase.',
  },
  {
    question: 'How can I contact customer support?',
    answer: <>Email <a href="mailto:trendfusion.support@gmail.com" className="font-semibold text-primary hover:underline">trendfusion.support@gmail.com</a> with your question. Including your order number, when relevant, helps us assist you.</>,
  },
  {
    question: 'How do I become a seller?',
    answer: <>Start from the <Link to="/seller/register" className="font-semibold text-primary hover:underline">seller registration page</Link> and follow the steps to submit your details for review.</>,
  },
];

export function FaqPage() {
  return (
    <div className="mx-auto w-full max-w-4xl py-2 sm:py-4">
      <header className="mb-7 text-center sm:mb-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Help center</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Frequently Asked Questions</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Quick answers to common questions about shopping on TrendFusion.</p>
      </header>
      <section className="overflow-hidden rounded-2xl border bg-card divide-y" aria-label="Frequently asked questions">
        {faqs.map(({ question, answer }) => (
          <details key={question} className="group px-4 sm:px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:text-base">
              <span>{question}</span>
              <span aria-hidden="true" className="shrink-0 text-lg text-muted-foreground transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="pb-4 pr-7 text-sm leading-6 text-muted-foreground">{answer}</p>
          </details>
        ))}
      </section>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Still need help? <Link to="/contact" className="font-semibold text-primary hover:underline">Contact our support team</Link>.
      </p>
    </div>
  );
}
