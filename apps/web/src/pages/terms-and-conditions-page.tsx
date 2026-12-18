const sections = [
  {
    title: 'Using the marketplace',
    paragraphs: [
      'TrendFusion provides an online marketplace where customers can discover products offered by sellers. By using the website, you agree to use it lawfully and in a way that does not interfere with other users or the service.',
      'You are responsible for keeping your account credentials secure and for activity carried out through your account. Please provide accurate information and let us know if you believe your account has been used without permission.',
    ],
  },
  {
    title: 'Products, orders, and availability',
    paragraphs: [
      'Product descriptions, images, prices, and availability are supplied for shopping purposes and may be updated by sellers. An order is subject to product availability and confirmation through the checkout process.',
      'Delivery, cancellation, and return options may vary by product, seller, destination, and order status. Review the information shown for your order and contact support if you need assistance.',
    ],
  },
  {
    title: 'Seller responsibilities',
    paragraphs: [
      'Sellers are responsible for the accuracy of their product listings and for fulfilling accepted orders in accordance with marketplace requirements and applicable law.',
    ],
  },
  {
    title: 'Acceptable use',
    paragraphs: [
      'Do not use the marketplace to break the law, submit misleading information, infringe another person’s rights, disrupt the service, or attempt to access accounts or systems without authorization.',
    ],
  },
  {
    title: 'Content and service availability',
    paragraphs: [
      'The TrendFusion name, website design, and platform content are protected by applicable intellectual property laws. Product names and materials may belong to their respective owners.',
      'We work to keep the marketplace available and accurate, but features or content may change and access may occasionally be interrupted for maintenance or other reasons.',
    ],
  },
  {
    title: 'Updates and contact',
    paragraphs: [
      'These terms may be updated as the marketplace evolves. Continued use of the website after updated terms are published means you accept the revised terms.',
      'For questions about these terms, contact trendfusion.support@gmail.com.',
    ],
  },
];

export function TermsAndConditionsPage() {
  return (
    <article className="mx-auto w-full max-w-4xl py-2 sm:py-4">
      <header className="mb-7 text-center sm:mb-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Marketplace guidelines</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Terms &amp; Conditions</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Please review these guidelines for using the TrendFusion marketplace.</p>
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
