import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Landmark, MapPin, ShoppingBag } from 'lucide-react';
import { Link } from 'wouter';
import { checkoutReceiptIdPattern, transferReferencePattern } from '../../shared/checkout-reference';
import { instagramUsernamePattern } from '../../shared/checkout-instagram';
import { client } from '../lib/api';
import { loadBag, saveBag } from '../lib/bag';
import { deliveryFee, image, money, products } from '../lib/catalog';

type Receipt = { id: string; total: number; token: string };
const receiptKey = 'ethernyx-checkout-receipt-v2';
const account = '130100216374';

function readReceipt(): Receipt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(receiptKey) ?? 'null');
    return value && typeof value.id === 'string' && checkoutReceiptIdPattern.test(value.id) && typeof value.token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value.token) && Number.isSafeInteger(value.total) && value.total > 0 ? value : null;
  } catch { return null; }
}

export default function Checkout() {
  const [bag] = useState(loadBag);
  const items = products.filter(product => bag[product.id] > 0).map(({ id }) => ({ id, quantity: bag[id] }));
  const subtotal = products.reduce((sum, product) => sum + product.price * (bag[product.id] ?? 0), 0);
  const [order, setOrder] = useState(() => items.length ? null : readReceipt());
  const [notified, setNotified] = useState(false);
  const [statusError, setStatusError] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, [order]);

  useEffect(() => {
    if (!order) return;
    let active = true;
    void client.checkout.status({ id: order.id, token: order.token }).then(result => {
      if (active && result.state === 'notified') setNotified(true);
    }).catch(() => { if (active) setStatusError(true); });
    return () => { active = false; };
  }, [order]);

  const report = async () => {
    if (!order || pending || notified) return;
    setPending(true); setError(''); setStatusError(false);
    try {
      const result = await client.checkout.report({ id: order.id, token: order.token });
      if (result.state === 'notified') setNotified(true);
    } catch (reason) {
      const code = (reason as { code?: string } | null)?.code;
      setError(code === 'TOO_MANY_REQUESTS'
        ? 'Түр хүлээгээд дахин оролдоно уу. Мөнгийг дахин шилжүүлэх хэрэггүй.'
        : 'Мэдэгдэл илгээгдсэнийг баталгаажуулж чадсангүй. Мөнгийг дахин шилжүүлэхгүйгээр түр хүлээгээд дахин оролдоно уу.');
    } finally { setPending(false); }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || order || !items.length) return;
    const fields = new FormData(event.currentTarget);
    const instagramUsername = String(fields.get('instagramUsername') ?? '').trim();
    if (!instagramUsernamePattern.test(instagramUsername)) {
      setError(instagramUsername
        ? 'Instagram профайлын холбоос биш, зөвхөн хэрэглэгчийн нэрээ бичээрэй. Жишээ: @ner.'
        : 'Instagram хэрэглэгчийн нэрээ оруулна уу.');
      event.currentTarget.querySelector<HTMLInputElement>('#checkout-instagram')?.focus();
      return;
    }
    setPending(true); setError('');
    try {
      const receipt = await client.checkout.create({ phone: String(fields.get('phone')), address: String(fields.get('address')).trim(), instagramUsername, items });
      setOrder(receipt);
      try { sessionStorage.setItem(receiptKey, JSON.stringify(receipt)); } catch { /* receipt remains visible */ }
      saveBag({});
    } catch (reason) {
      const code = (reason as { code?: string } | null)?.code;
      setError(code === 'BAD_REQUEST'
        ? 'Утасны дугаар, хүргэлтийн хаяг, Instagram хэрэглэгчийн нэр болон сагсаа шалгана уу.'
        : 'Одоогоор захиалга хадгалах боломжгүй байна. Мөнгө шилжүүлэхгүйгээр түр хүлээгээд дахин оролдоорой.');
    } finally { setPending(false); }
  };

  const copy = async (value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(`${label} хууллаа.`); }
    catch { setCopied('Хуулах боломжгүй. Гараар хуулна уу.'); }
  };

  return <div className="storefront checkout-page">
    <header className="site-header">
      <div className="wrap nav-inner"><Link href="/" className="logo" aria-label="ETHERNYX — нүүр хуудас"><img src={image('ethernyx-wordmark')} alt="ETHERNYX"/></Link><Link className="checkout-back" href="/"><ArrowLeft size={15} aria-hidden="true"/> Дэлгүүр рүү буцах</Link></div>
    </header>
    <main className="checkout-main">
      <div className="checkout-intro"><p className="section-label">{order ? '02 / ТӨЛБӨР' : '01 / ХҮРГЭЛТ'}</p><h1 tabIndex={-1} ref={heading}>{order ? 'Дансаар төлөх' : 'Хүргэлтийн мэдээлэл'}</h1></div>
      {!order && !items.length ? <section className="checkout-card checkout-empty">
        <ShoppingBag size={28} aria-hidden="true"/><h2>Таны сагс хоосон байна</h2><Link className="btn primary" href="/">Дэлгүүр рүү буцах <ArrowRight size={15} aria-hidden="true"/></Link>
      </section> : <div className="checkout-grid">
        {order ? <>
          {!notified && <section className="checkout-card" aria-labelledby="bank-heading">
            <h2 id="bank-heading"><Landmark size={19} aria-hidden="true"/> Банкны мэдээлэл</h2>
            <dl className="checkout-values">
              <dt>Банк</dt><dd>Төрийн банк</dd>
              <dt>Данс эзэмшигч</dt><dd>Алтанхүү Ууганбаяр</dd>
              <dt>Дансны дугаар</dt><dd><button className="bank-copy checkout-copy" type="button" aria-label={`Дансны дугаар хуулах: ${account}`} onClick={() => copy(account, 'Дансны дугаарыг')}>{account}<Copy size={14} aria-hidden="true"/></button></dd>
              <dt>Гүйлгээний утга</dt><dd><button className="bank-copy checkout-copy" type="button" aria-label={`Гүйлгээний утга хуулах: ${order.id}`} onClick={() => copy(order.id, 'Гүйлгээний утгыг')}>{order.id}<Copy size={14} aria-hidden="true"/></button></dd>
            </dl>
            <dl className="checkout-values checkout-totals"><dt className="checkout-sum">Шилжүүлэх дүн</dt><dd className="checkout-sum">{money(order.total)}</dd></dl>
            <p className="checkout-note">{transferReferencePattern.test(order.id)
              ? 'Гүйлгээний утгад зөвхөн дээрх 6 цифрийг зайгүй бичээрэй.'
              : 'Шилжүүлэхдээ гүйлгээний утгад захиалгын дугаарыг бүтнээр нь бичээрэй.'}</p>
            <span className="checkout-status" role="status">{copied}</span>
          </section>}
          <section className="checkout-card checkout-progress" aria-labelledby="payment-status">
            <div role="status">
              <h2 id="payment-status"><Check size={19} aria-hidden="true"/> {notified ? 'Баярлалаа!' : 'Шилжүүлэг хийсний дараа'}</h2>
              {!notified && <p className="checkout-help">Шилжүүлгээ хийсний дараа доорх товчийг дарна уу. Захиалгын мэдээллийг дэлгүүрт имэйлээр илгээнэ.</p>}
            </div>
            {!notified ? <button className="btn primary" disabled={pending} type="button" onClick={report}>{pending ? 'Илгээж байна…' : 'Шилжүүлэг хийсэн'}</button> : <dl className="checkout-values"><dt>Захиалгын дугаар</dt><dd>{order.id}</dd><dt>Дүн</dt><dd>{money(order.total)}</dd></dl>}
            {statusError && !notified && <p className="checkout-error" role="status">Өмнөх мэдэгдлийн төлвийг шалгаж чадсангүй. Шилжүүлгээ давталгүйгээр мэдэгдлээ дахин илгээж болно.</p>}
            {error && !notified && <p className="checkout-error" role="alert">{error}</p>}
          </section>
        </> : <>
          <section className="checkout-card" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading"><MapPin size={19} aria-hidden="true"/> Хүлээн авагчийн мэдээлэл</h2>
            <form className="bank-checkout checkout-form" onSubmit={submit} aria-busy={pending}>
              <label>Утасны дугаар<input name="phone" type="tel" autoComplete="tel" placeholder="99112233" pattern={String.raw`(?:\+976 ?)?[0-9]{8}`} required /></label>
              <label>Хүргэлтийн хаяг<textarea name="address" autoComplete="street-address" placeholder="Дүүрэг, хороо, гудамж эсвэл байр, орц, тоот" minLength={8} maxLength={350} rows={3} required /></label>
              <div className="grid gap-1.5">
                <label htmlFor="checkout-instagram">Instagram хэрэглэгчийн нэр</label>
                <input id="checkout-instagram" name="instagramUsername" type="text" placeholder="@ner" maxLength={31} autoCapitalize="none" spellCheck={false} aria-describedby="checkout-instagram-help" required />
                <p id="checkout-instagram-help" className="text-xs leading-relaxed text-neutral-400">Төлбөр рүү үргэлжлүүлэхийн тулд Instagram хэрэглэгчийн нэрээ заавал оруулна уу. Жишээ: @ner.</p>
              </div>
              <button className="btn primary" disabled={pending} type="submit">{pending ? 'Хадгалж байна…' : 'Төлбөр рүү үргэлжлүүлэх'}<ArrowRight size={15} aria-hidden="true"/></button>
              {error && <p className="checkout-error" role="alert">{error}</p>}
            </form>
          </section>
          <section className="checkout-card" aria-labelledby="totals-heading">
            <h2 id="totals-heading"><ShoppingBag size={19} aria-hidden="true"/> Захиалгын дүн</h2>
            <dl className="checkout-values"><dt>Бараа</dt><dd>{money(subtotal)}</dd><dt>Хүргэлт</dt><dd>{money(deliveryFee)}</dd><dt className="checkout-sum">Нийт</dt><dd className="checkout-sum">{money(subtotal + deliveryFee)}</dd></dl>
          </section>
        </>}
      </div>}
    </main>
  </div>;
}
