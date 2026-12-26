const faqEntries = Object.freeze([
  {
    topic: 'payment',
    question: 'What payment methods are supported?',
    answer: 'Checkout supports Razorpay in Test Mode and Cash on Delivery for eligible products and locations. Check checkout for the payment choices available for your order.',
  },
  {
    topic: 'cancellation',
    question: 'When can I cancel an order?',
    answer: 'Current order logic allows cancellation only while the order is PENDING and no item fulfillment has started. A paid Razorpay order requires a refund before cancellation. Contact support about a specific order.',
  },
  {
    topic: 'returns',
    question: 'What is the return or refund policy?',
    answer: 'TrendFusion does not have a verified general return or refund policy in the current app settings. Contact support for help with a specific order.',
  },
  {
    topic: 'shipping',
    question: 'What are the shipping charges and delivery times?',
    answer: 'The current checkout calculates a shipping charge of zero. The app does not provide a verified delivery-time estimate. Sign in to ask about a specific order status or tracking.',
  },
  {
    topic: 'support',
    question: 'How can I contact customer support?',
    answer: 'Email trendfusion.support@gmail.com with your question. Include your order number when relevant.',
  },
  {
    topic: 'product_search',
    question: 'How do I find a product?',
    answer: 'Use the search bar to look for styles or brands, or browse by department and use product filters to narrow your options.',
  },
  {
    topic: 'order_status',
    question: 'How can I check my order status?',
    answer: 'Sign in to ask this chat about your order status and tracking, or open My Orders to view the latest details for your purchases.',
  },
  {
    topic: 'seller',
    question: 'How do I become a seller?',
    answer: 'Start from the seller registration page and follow the steps to submit your details for review.',
  },
  {
    topic: 'marketplace',
    question: 'What is TrendFusion?',
    answer: 'TrendFusion is a multi-vendor fashion e-commerce marketplace. Customers can browse apparel, search by style or brand, and shop products listed by marketplace sellers.',
  },
]);

module.exports = { faqEntries };
