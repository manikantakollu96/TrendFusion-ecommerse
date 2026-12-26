import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, LoaderCircle, RotateCw, Send, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router';
import { CloudinaryImage } from '@/components/cloudinary-image';
import { useSendChatMessageMutation, type ChatHistoryEntry, type ChatOrder, type ChatProduct } from '@/features/chat/chat.api';
import { apiErrorMessage } from '@/lib/api-error-message';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  retryText?: string;
  products?: ChatProduct[];
  orders?: ChatOrder[];
};

const MAX_CHAT_MESSAGES = 30;

function appendChatMessage(messages: ChatMessage[], message: ChatMessage): ChatMessage[] {
  return [...messages, message].slice(-MAX_CHAT_MESSAGES);
}

function requestHistory(messages: ChatMessage[], currentText: string, includeCurrent: boolean): ChatHistoryEntry[] {
  const previousMessages = messages.filter((message) => !message.retryText);
  if (!includeCurrent) {
    const failedUserMessage = [...previousMessages].reverse().findIndex((message) => message.role === 'user' && message.text === currentText);
    if (failedUserMessage >= 0) previousMessages.splice(previousMessages.length - failedUserMessage - 1, 1);
  }

  const history: ChatHistoryEntry[] = [];
  let totalCharacters = 0;
  for (const message of previousMessages.slice(-6).reverse()) {
    const content = message.text.trim().slice(-1000);
    if (!content || totalCharacters + content.length > 3000) continue;
    history.unshift({ role: message.role, content });
    totalCharacters += content.length;
  }
  return history;
}

function readableStatus(status: string) {
  return status.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const welcomeMessage: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I can help search products, answer FAQs, and—when you’re signed in—check your wishlist, cart, and order status or tracking.',
};

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [announcement, setAnnouncement] = useState('');
  const [sendChatMessage, { isLoading }] = useSendChatMessageMutation();
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isLoading, open]);

  const send = async (text: string, includeUserMessage: boolean) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    setAnnouncement(includeUserMessage ? 'Message sent. Waiting for the assistant.' : 'Retrying your message.');
    const history = requestHistory(messages, trimmed, includeUserMessage);
    if (includeUserMessage) {
      setMessages((current) => appendChatMessage(current, { id: crypto.randomUUID(), role: 'user', text: trimmed }));
      setDraft('');
    } else {
      setMessages((current) => current.filter((item) => item.retryText !== trimmed));
    }

    try {
      const result = await sendChatMessage({ message: trimmed, history }).unwrap();
      setMessages((current) => appendChatMessage(current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: result.data.message,
        products: result.data.products,
        orders: result.data.orders,
      }));
      setAnnouncement('Assistant response received.');
    } catch (error) {
      setMessages((current) => appendChatMessage(current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: apiErrorMessage(error, 'I could not send that right now. Please try again.'),
        retryText: trimmed,
      }));
      setAnnouncement('Message could not be sent. Retry is available.');
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send(draft, true);
  };

  return <div className="fixed bottom-4 right-4 z-[80] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
    {open && <section id="trendfusion-chat-panel" role="dialog" aria-labelledby="trendfusion-chat-title" className="flex h-[min(70dvh,34rem)] w-[min(calc(100vw-2rem),24rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl shadow-black/20">
      <header className="flex shrink-0 items-center justify-between gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Bot size={19} aria-hidden="true"/></span>
          <div className="min-w-0"><h2 id="trendfusion-chat-title" className="truncate text-sm font-semibold">TrendFusion Assistant</h2><p className="text-xs text-white/70">Product search &amp; FAQs</p></div>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={19}/></button>
      </header>

      <div ref={listRef} role="log" aria-label="Chat messages" aria-live="polite" aria-atomic="false" aria-relevant="additions text" className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-background p-3 sm:p-4">
        {messages.map((message) => <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div className={`min-w-0 ${message.role === 'user' ? 'max-w-[88%]' : 'w-full'}`}>
            <div className={`w-fit max-w-full rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.role === 'user' ? 'ml-auto rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border border-border bg-card text-foreground'}`}>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
              {message.retryText && <button type="button" aria-label="Retry sending this message" disabled={isLoading} onClick={() => void send(message.retryText || '', false)} className="mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-md font-semibold text-primary underline-offset-2 hover:underline disabled:opacity-60"><RotateCw size={14} aria-hidden="true"/> Retry</button>}
            </div>
            {!!message.products?.length && <div role="region" className="mt-2 grid grid-cols-1 gap-2 min-[390px]:grid-cols-2" aria-label="Matching products">
              {message.products.map((product) => <article key={product.id} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card text-foreground">
                <div className="flex h-24 items-center justify-center bg-secondary/50 p-1.5">
                  {product.imageUrl
                    ? <CloudinaryImage src={product.imageUrl} alt={product.imageAlt || product.name} loading="lazy" decoding="async" className="h-full w-full object-contain"/>
                    : <span className="px-2 text-center text-xs text-muted-foreground">Image unavailable</span>}
                </div>
                <div className="space-y-1.5 p-2.5">
                  <h3 className="line-clamp-2 text-xs font-semibold leading-4">{product.name}</h3>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
                    <strong>{product.priceDisplay || 'Price unavailable'}</strong>
                    <span className={product.availability === 'In stock' ? 'text-primary' : 'text-muted-foreground'}>{product.availability}</span>
                  </div>
                  <Link to={product.productPath} className="inline-flex min-h-8 w-full items-center justify-center rounded-lg bg-primary px-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">View Product</Link>
                </div>
              </article>)}
            </div>}
            {!!message.orders?.length && <div role="region" className="mt-2 grid grid-cols-1 gap-2" aria-label="Your order details">
              {message.orders.map((order) => <article key={order.orderNumber} className="min-w-0 rounded-xl border border-border bg-card p-3 text-foreground">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Order</p><p className="break-all text-xs font-semibold">{order.orderNumber}</p></div>
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold">{readableStatus(order.status)}</span>
                </div>
                <ul className="mt-2 space-y-2">
                  {order.items.map((item, index) => <li key={`${order.orderNumber}-${index}`} className="min-w-0 text-xs">
                    <p className="break-words font-medium">{item.productName}</p>
                    {item.trackingNumber && <p className="mt-1 break-all text-muted-foreground">Tracking number: <span className="font-medium text-foreground">{item.trackingNumber}</span></p>}
                  </li>)}
                </ul>
              </article>)}
            </div>}
          </div>
        </div>)}
        {isLoading && <div className="flex justify-start"><div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-2.5 text-sm text-muted-foreground"><LoaderCircle size={15} className="animate-spin" aria-hidden="true"/><span>Looking into that…</span></div></div>}
      </div>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{isLoading ? 'Assistant is looking into your message.' : announcement}</div>

      <form onSubmit={submit} className="flex shrink-0 items-center gap-2 border-t border-border bg-card p-3">
        <label className="sr-only" htmlFor="trendfusion-chat-input">Message TrendFusion Assistant</label>
        <input ref={inputRef} id="trendfusion-chat-input" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} placeholder="Ask about products or FAQs" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"/>
        <button type="submit" disabled={isLoading || !draft.trim()} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"><Send size={17}/></button>
      </form>
    </section>}

    <button ref={launcherRef} type="button" onClick={() => setOpen((current) => !current)} aria-label={open ? 'Close TrendFusion chat' : 'Open TrendFusion chat'} aria-expanded={open} aria-controls="trendfusion-chat-panel" className="grid h-14 w-14 place-items-center rounded-full bg-primary p-0 text-primary-foreground shadow-lg shadow-black/20 transition duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0">
      {open ? <X size={22} aria-hidden="true"/> : <span className="relative grid place-items-center"><Bot size={25} strokeWidth={1.9} aria-hidden="true"/><Sparkles size={11} strokeWidth={2.3} aria-hidden="true" className="absolute -right-1.5 -top-1.5"/></span>}
    </button>
  </div>;
}
