import { Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { initAnalytics, trackPageview } from './analytics';
import Header from './components/Header';
import Footer from './components/Footer';
import ToastHost from './components/ToastHost';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Product from './pages/Product';
import Cart from './pages/Cart';
import Builder from './pages/Builder';
import Checkout from './pages/Checkout';
import ThankYou from './pages/ThankYou';
import Account from './pages/Account';
import Partner from './pages/Partner';
import Legal from './pages/Legal';
import About from './pages/About';

function ScrollToTop() {
  const { pathname } = useLocation();
  // Block body so the effect returns nothing — a concise arrow would return
  // whatever window.scrollTo() returns, and smooth-scroll browser extensions
  // patch it to return a non-function, which React mistakes for a cleanup
  // fn ("destroy is not a function") and crashes the whole tree.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Инициализирует Yandex.Metrica и шлёт просмотр на каждый переход по SPA.
function RouteAnalytics() {
  const { pathname, search } = useLocation();
  useEffect(() => { initAnalytics(); }, []);
  useEffect(() => { trackPageview(pathname + search); }, [pathname, search]);
  return null;
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <RouteAnalytics />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/look/:id" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/thank-you/:orderId" element={<ThankYou />} />
          <Route path="/account" element={<Account />} />
          <Route path="/partner" element={<Partner />} />
          <Route path="/about" element={<About />} />
          <Route path="/legal/:doc" element={<Legal />} />
        </Routes>
      </main>
      <Footer />
      <ToastHost />
    </div>
  );
}
