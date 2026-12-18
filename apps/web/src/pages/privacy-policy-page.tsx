const sections = [
  {
    title: 'Information we handle',
    paragraphs: [
      'When you use TrendFusion, you may provide account and contact details, delivery information, and messages you send to our support team.',
      'We also handle information related to your marketplace activity, such as products you view, cart contents, and order details, so the services you request can work.',
    ],
  },
  {
    title: 'How information is used',
    paragraphs: [
      'Information is used to operate and maintain your account, help complete marketplace transactions, provide order updates, respond to support requests, and protect the platform from misuse.',
      'We may also use aggregated or otherwise non-identifying information to understand how the marketplace is used and improve its features.',
    ],
  },
  {
    title: 'When information is shared',
    paragraphs: [
      'Details needed to fulfill an order, such as relevant delivery and product information, may be shared with the seller involved in that order.',
      'Information may also be handled by service providers that support platform operations, or disclosed when required to comply with applicable law or protect users and the marketplace.',
    ],
  },
  {
    title: 'Cookies and device storage',
    paragraphs: [
      'The website may use cookies or similar browser storage to support essential functions, remember preferences, and keep the service working reliably. You can manage cookies through your browser settings; disabling them may affect some features.',
    ],
  },
  {
    title: 'Retention and security',
    paragraphs: [
      'Information is retained for as long as needed to provide the service, manage transactions and support, and meet applicable legal or operational requirements.',
      'We use reasonable measures intended to protect information, but no online service can guarantee that information is completely secure.',
    ],
  },
  {
    title: 'Your choices and questions',
    paragraphs: [
      'You can review and update certain account details through your account. For questions or requests relating to your information, contact trendfusion.support@gmail.com. Additional privacy rights may apply depending on where you live.',
    ],
  },
];

export function PrivacyPolicyPage() {
  return (
    <article className="mx-auto w-full max-w-4xl py-2 sm:py-4">
      <header className="mb-7 text-center sm:mb-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Your information</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">An overview of how information is handled when you use TrendFusion.</p>
      </header>
      <div className="space-y-4">
        {sections.map(({ title, paragraphs }) => (
          <section key={title} className="rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm leading-6 text-muted-foreground">{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}
