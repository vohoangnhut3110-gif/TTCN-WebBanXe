import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import QrPaymentModal from "./components/QrPaymentModal";
import {
  Menu as MenuIcon,
  X,
  Plus,
  Minus,
  ArrowUpRight,
  ChevronRight,
  Search,
  UserRound,
  ShoppingBag,
  CalendarDays,
  Wrench,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Gauge,
  ShieldCheck,
  Zap,
  Trash2,
  Fuel,
  Cog,
  Users,
  Tag,
  Bookmark,
  Layers,
} from "lucide-react";
import Header from "./components/Header.jsx";
import HeroLeft from "./components/HeroLeft.jsx";
import HeroRight from "./components/HeroRight.jsx";
import ParcelBox from "./components/ParcelBox.jsx";
import Pings from "./components/Pings.jsx";
import FloatingIcons from "./components/FloatingIcons.jsx";
import Staff from "./components/Staff.jsx";
import AdminProductManager from "./components/AdminProductManager.jsx";
import { mut, uid } from "./store.js";
import { useDeliveryScene } from "./hooks/useDeliveryScene.js";

const ease = [0.16, 1, 0.3, 1];

const DARK_LUXURY_STYLES = `
/* ===== 01. PRODUCT CARD — DARK LUXURY ===== */
.product-card.dl-card {
  min-width: 0;
  background: #121316 !important;
  color: #ffffff !important;
  border-radius: 20px !important;
  overflow: hidden !important;
  border: 1px solid rgba(255, 255, 255, 0.08) !important;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18) !important;
  display: flex !important;
  flex-direction: column !important;
  cursor: pointer;
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s;
}
.product-card.dl-card:hover {
  transform: translateY(-5px);
  border-color: rgba(255, 255, 255, 0.2) !important;
  box-shadow: 0 24px 52px rgba(0, 0, 0, 0.28) !important;
}
.dl-card-media {
  position: relative;
  height: clamp(230px, 24vw, 300px);
  background: #191b20;
  overflow: hidden;
}
.dl-card-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: none !important;
  transition: transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
}
.product-card.dl-card:hover .dl-card-media img {
  transform: scale(1.045);
}
.dl-card-fade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(18, 19, 22, 0.06) 0%,
    rgba(18, 19, 22, 0) 48%,
    rgba(18, 19, 22, 0.86) 86%,
    #121316 100%
  );
  pointer-events: none;
}
.dl-card-badge {
  position: absolute;
  left: 16px;
  top: 16px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(20, 21, 25, 0.74);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f3f4f6;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.2;
}
.dl-card-badge i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d40000;
  display: inline-block;
  box-shadow: 0 0 8px rgba(212, 0, 0, 0.85);
}
.dl-bookmark-btn {
  position: absolute;
  right: 16px;
  top: 16px;
  z-index: 2;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(24, 25, 30, 0.68);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #ffffff;
  display: grid;
  place-items: center;
  padding: 0;
  transition: background 0.2s, border-color 0.2s, transform 0.2s;
}
.dl-bookmark-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.38);
  transform: scale(1.06);
}
.dl-bookmark-btn.saved {
  background: rgba(212, 0, 0, 0.88);
  border-color: #d40000;
  color: #ffffff;
}
.dl-card-body {
  padding: 6px 24px 24px;
  display: flex;
  flex-direction: column;
  flex: 1;
}
.dl-card-meta {
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: #9ca3af;
  display: flex;
  align-items: center;
  gap: 6px;
}
.dl-card-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #ffffff;
  margin: 6px 0 14px;
  line-height: 1.25;
}
.dl-pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 22px;
}
.dl-spec-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 13px;
  border-radius: 999px;
  background: #1b1d22;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: #e5e7eb;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.2;
}
.dl-card-footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.dl-card-price {
  font-size: 20px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
  white-space: nowrap;
}
.dl-detail-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  color: #121316;
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  white-space: nowrap;
  transition: background 0.2s, transform 0.2s;
}
.dl-detail-btn:hover {
  background: #f1f2f4;
  transform: translateY(-1px);
}

/* ===== 02. QUICK VIEW MODAL — BENTO GRID ===== */
.product-detail-modal.dl-modal {
  position: relative !important;
  width: min(780px, 94vw) !important;
  max-height: 92vh !important;
  overflow-y: auto !important;
  background: #131418 !important;
  color: #ffffff !important;
  border-radius: 24px !important;
  padding: 0 !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  box-shadow: 0 32px 80px rgba(0, 0, 0, 0.6) !important;
}
.dl-modal-banner {
  position: relative;
  height: 310px;
  width: 100%;
  background: #181a20;
  overflow: hidden;
}
.dl-modal-banner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.dl-modal-banner-overlay {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      180deg,
      rgba(19, 20, 24, 0.12) 0%,
      rgba(19, 20, 24, 0.42) 45%,
      rgba(19, 20, 24, 0.94) 88%,
      #131418 100%
    ),
    linear-gradient(
      90deg,
      rgba(19, 20, 24, 0.86) 0%,
      rgba(19, 20, 24, 0.32) 55%,
      transparent 100%
    );
}
.dl-modal-close {
  position: absolute;
  right: 20px;
  top: 20px;
  z-index: 3;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #ffffff;
  display: grid;
  place-items: center;
  padding: 0;
  transition: background 0.2s, transform 0.2s;
}
.dl-modal-close:hover {
  background: rgba(255, 255, 255, 0.28);
  transform: rotate(90deg);
}
.dl-modal-hero-info {
  position: absolute;
  left: 28px;
  right: 28px;
  bottom: 18px;
  z-index: 2;
}
.dl-modal-eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #e2e8f0;
  font-weight: 500;
  margin-bottom: 6px;
}
.dl-red-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d40000;
  display: inline-block;
  box-shadow: 0 0 8px rgba(212, 0, 0, 0.85);
}
.dl-modal-title {
  font-size: clamp(1.85rem, 3vw, 2.4rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  color: #ffffff;
  margin: 0 0 4px;
  line-height: 1.15;
}
.dl-modal-price {
  font-size: 1.45rem;
  font-weight: 600;
  color: #ffffff;
  margin-bottom: 4px;
}
.dl-modal-subtitle {
  margin: 0;
  font-size: 15px;
  color: #cbd5e1;
}
.dl-modal-content {
  padding: 18px 28px 28px;
  background: #131418;
}
.dl-bento-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.dl-bento-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: #1a1c21;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  min-width: 0;
}
.dl-bento-item svg {
  color: #9ca3af;
  flex-shrink: 0;
}
.dl-bento-item > div {
  min-width: 0;
}
.dl-bento-item span {
  display: block;
  font-size: 13px;
  color: #9ca3af;
  margin-bottom: 3px;
}
.dl-bento-item strong {
  display: block;
  font-size: 14.5px;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dl-desc-section {
  margin-bottom: 24px;
}
.dl-desc-section h4 {
  margin: 0 0 10px;
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}
.dl-desc-highlight {
  border-left: 2.5px solid #d40000;
  padding-left: 11px;
  font-size: 14.5px;
  font-weight: 500;
  color: #f1f5f9;
  margin-bottom: 10px;
}
.dl-desc-section p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.65;
  color: #9ca3af;
  white-space: pre-line;
}
.dl-modal-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.dl-btn-primary,
.dl-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 14px 18px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background 0.2s, border-color 0.2s;
}
.dl-btn-primary {
  background: #c81010;
  color: #ffffff;
}
.dl-btn-primary:hover {
  background: #dc1414;
  transform: translateY(-1px);
}
.dl-btn-secondary {
  background: #1a1c21;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.dl-btn-secondary:hover {
  background: #23262d;
  border-color: rgba(255, 255, 255, 0.3);
  transform: translateY(-1px);
}

@media (max-width: 900px) {
  .dl-bento-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .dl-modal-banner {
    height: 240px;
  }
  .dl-modal-hero-info {
    left: 20px;
    right: 20px;
    bottom: 14px;
  }
  .dl-modal-content {
    padding: 16px 20px 24px;
  }
  .dl-bento-grid,
  .dl-modal-actions {
    grid-template-columns: 1fr;
  }
}
`;

export default function App() {
  const [cars, setCars] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // 1. Cập nhật fetchProducts trong App()
  const fetchProducts = async () => {
    try {
      const [resCars, resParts] = await Promise.all([
        fetch("/api/cars"),
        fetch("/api/parts"),
      ]);
      const dataCars = await resCars.json();
      const dataParts = await resParts.json();

      if (Array.isArray(dataCars)) {
        setCars(
          dataCars.map((c) => ({
            id: `car-${c.vehicle_id}`,
            rawId: c.vehicle_id,
            variantId: c.variant_id,
            sku: c.sku,
            kind: "car",
            itemType: "vehicle",
            name: c.vehicle_name,
            brand: c.brand_name || "Neural Auto",
            type: c.vehicle_type === "motorcycle" ? "Xe máy" : "Ô tô",
            price: Number(c.price || 0).toLocaleString("vi-VN") + "₫",
            spec:
              [
                c.engine_capacity_cc ? `${c.engine_capacity_cc} cc` : null,
                c.transmission,
                c.fuel_type,
              ]
                .filter(Boolean)
                .join(" • ") || "Tiêu chuẩn",
            engine: c.engine_capacity_cc
              ? `${c.engine_capacity_cc} cc`
              : "Đang cập nhật",
            transmission: c.transmission || "Đang cập nhật",
            fuel: c.fuel_type || "Đang cập nhật",
            seats: c.seat_count ? `${c.seat_count} chỗ` : "Đang cập nhật",
            testRide: Boolean(c.is_test_ride_available),
            shortDescription: c.short_description || "",
            description: c.description || "",
            power: c.seat_count ? `${c.seat_count} chỗ` : "",
            year: c.model_year || "2026",
            image:
              c.image_url ||
              "https://images.unsplash.com/photo-1614200187524-dc4b892acabf?auto=format&fit=crop&w=1000&q=85",
            tag: c.is_test_ride_available ? "Lái thử" : "Mới về",
          })),
        );
      }

      if (Array.isArray(dataParts)) {
        setAccessories(
          dataParts.map((p) => ({
            id: `part-${p.part_id}`,
            rawId: p.part_id,
            sku: p.sku,
            kind: "part",
            itemType: "spare_part",
            name: p.part_name,
            category: p.category || "Phụ kiện",
            description: p.description || "",
            stock: Number(p.stock_quantity ?? 0),
            price: Number(p.price).toLocaleString("vi-VN") + "₫",
            image:
              p.image_url ||
              "https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=800&q=80",
          })),
        );
      }
    } catch (err) {
      console.error("Lỗi tải sản phẩm từ API:", err);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [user, setUser] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("neuralAutoUser") || "null",
      );
      if (saved && !saved.user_id) {
        localStorage.removeItem("neuralAutoUser");
        return null;
      }
      return saved;
    } catch {
      localStorage.removeItem("neuralAutoUser");
      return null;
    }
  });

  const isStaffUser = Boolean(user && user.role !== "customer");

  const [page, setPage] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("neuralAutoUser") || "null",
      );
      return saved && saved.user_id && saved.role !== "customer"
        ? "staff"
        : "home";
    } catch {
      return "home";
    }
  });

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("neuralAutoCart") || "[]");
    } catch {
      return [];
    }
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Tất cả");
  const [notice, setNotice] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const { sceneRef } = useDeliveryScene();

  const navigate = (next) => {
    if (isStaffUser) {
      setPage("staff");
      setMobileMenu(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setPage(next);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const persistCart = (next) => {
    setCart(next);
    try {
      localStorage.setItem("neuralAutoCart", JSON.stringify(next));
    } catch {}
  };

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((x) => x.id === item.id);
      const next = existing
        ? prev.map((x) =>
            x.id === item.id ? { ...x, qty: (x.qty || 1) + 1 } : x,
          )
        : [...prev, { ...item, qty: 1 }];
      try {
        localStorage.setItem("neuralAutoCart", JSON.stringify(next));
      } catch {}
      return next;
    });
    if (item.spec && user && user.role === "customer")
      mut("leads", (a) => [
        {
          id: uid(),
          name: user.name,
          phone: "",
          car: item.name,
          status: "Mới",
          owner: "",
          src: "Website",
          note: "Bấm quan tâm trên website",
          date: new Date().toISOString().slice(0, 10),
        },
        ...a,
      ]);
    setNotice(`${item.name} đã được thêm vào giỏ hàng`);
    setTimeout(() => setNotice(""), 2600);
  };

  const updateQty = (id, delta) => {
    setCart((prev) => {
      const next = prev
        .map((x) =>
          x.id === id ? { ...x, qty: Math.max(0, (x.qty || 1) + delta) } : x,
        )
        .filter((x) => (x.qty || 1) > 0);
      try {
        localStorage.setItem("neuralAutoCart", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const removeFromCart = (id) => {
    setCart((prev) => {
      const next = prev.filter((x) => x.id !== id);
      try {
        localStorage.setItem("neuralAutoCart", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearCart = () => {
    persistCart([]);
    setNotice("Đã xoá toàn bộ giỏ hàng");
    setTimeout(() => setNotice(""), 2200);
  };

  const cartCount = cart.reduce((s, x) => s + (x.qty || 1), 0);

  const parsePrice = (p) => {
    if (typeof p === "number") return p;
    return Number(String(p || "0").replace(/[^\d]/g, "")) || 0;
  };

  const cartTotal = cart.reduce(
    (s, x) => s + parsePrice(x.price) * (x.qty || 1),
    0,
  );

  const handleLogout = () => {
    localStorage.removeItem("neuralAutoUser");
    setUser(null);
    setPage("home");
    setNotice("Đã đăng xuất");
    setTimeout(() => setNotice(""), 2200);
  };

  const openAuth = (mode = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleAuth = async (e) => {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const password = form.get("password");

    if (authMode === "register") {
      const email = form.get("email") || "";
      const name = form.get("name") || email.split("@")[0];
      const phone = form.get("phone");

      try {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password, phone }),
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Đăng ký thất bại!");

        const nextUser = {
          user_id: data.user.user_id,
          name: data.user.name,
          email: data.user.email,
          phone: data.user.phone,
          role: data.user.role,
        };

        localStorage.setItem("neuralAutoUser", JSON.stringify(nextUser));
        setUser(nextUser);
        setAuthOpen(false);
        setNotice("Tạo tài khoản thành công!");
      } catch (error) {
        setNotice(error.message);
      }
      setTimeout(() => setNotice(""), 2600);
      return;
    }

    const identifier = form.get("identifier");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Đăng nhập thất bại!");

      const nextUser = {
        user_id: data.user.user_id,
        name: data.user.name,
        email: data.user.email,
        phone: data.user.phone,
        role: data.user.role === "sale" ? "sales" : data.user.role,
        role_name: data.user.role_name,
      };
      localStorage.setItem("neuralAutoUser", JSON.stringify(nextUser));
      setUser(nextUser);
      setAuthOpen(false);
      if (nextUser.role !== "customer") {
        setPage("staff");
      } else {
        setPage("home");
      }
      setNotice("Đăng nhập thành công!");
    } catch (error) {
      setNotice(error.message || "Không thể kết nối máy chủ!");
    }
    setTimeout(() => setNotice(""), 2600);
  };

  return (
    <div className="site-shell">
      <style>{DARK_LUXURY_STYLES}</style>
      <Header
        page={isStaffUser ? "staff" : page}
        navigate={navigate}
        user={user}
        openAuth={openAuth}
        onLogout={handleLogout}
        cartCount={isStaffUser ? 0 : cartCount}
        mobileMenu={mobileMenu}
        setMobileMenu={setMobileMenu}
      />
      <AnimatePresence mode="wait">
        {!isStaffUser && page === "home" && (
          <motion.main
            key="home"
            className="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <section className="hero" ref={sceneRef}>
              <div className="hero-orb orb-one" />
              <div className="hero-orb orb-two" />
              <div className="hero-grid" />
              <motion.div
                className="hero-visual"
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.5, ease }}
              >
                <img
                  src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=2000&q=90"
                  alt="Xe thể thao trong studio"
                />
                <div className="visual-shade" />
              </motion.div>
              <Pings />
              <div className="hero-content">
                <HeroLeft navigate={navigate} />
                <HeroRight />
              </div>
              <ParcelBox />
              <FloatingIcons />
              <div className="hero-bottomline">
                <span>01 / 03</span>
                <span>DESIGNED FOR THE DRIVE</span>
                <span>SCROLL TO EXPLORE ↓</span>
              </div>
            </section>
            <section className="intro section-pad">
              <div className="eyebrow">
                <span className="eyebrow-dot" /> SHOWROOM TUYỂN CHỌN
              </div>
              <div className="intro-row">
                <h2>
                  Không chỉ là một chiếc xe.
                  <br />
                  <span>Là cách bạn tiến về phía trước.</span>
                </h2>
                <p>
                  Từ những cỗ máy hiệu suất cao đến công nghệ di chuyển thế hệ
                  mới — khám phá chiếc xe sinh ra dành cho bạn.
                </p>
              </div>
              <div className="feature-strip">
                <div>
                  <Gauge />
                  <strong>Hiệu suất vượt trội</strong>
                  <span>Trải nghiệm lái khác biệt</span>
                </div>
                <div>
                  <ShieldCheck />
                  <strong>An tâm trên mọi hành trình</strong>
                  <span>Kiểm định minh bạch</span>
                </div>
                <div>
                  <Zap />
                  <strong>Công nghệ tiên phong</strong>
                  <span>Sẵn sàng cho tương lai</span>
                </div>
              </div>
            </section>
            <CarSection
              cars={cars}
              cart={cart}
              navigate={navigate}
              addToCart={addToCart}
              onSelect={setSelectedProduct}
            />
            <section className="service-banner section-pad">
              <div className="service-banner-copy">
                <div className="eyebrow light">
                  <span className="eyebrow-dot" /> DỊCH VỤ HẬU MÃI
                </div>
                <h2>
                  Chăm xe đúng cách.
                  <br />
                  <em>An tâm mỗi ngày.</em>
                </h2>
                <p>
                  Đặt lịch bảo dưỡng dễ dàng cùng đội ngũ kỹ thuật viên chuyên
                  nghiệp.
                </p>
                <button
                  className="btn btn-light"
                  onClick={() => navigate("service")}
                >
                  Đặt lịch dịch vụ <ArrowUpRight size={16} />
                </button>
              </div>
              <div className="service-banner-art">
                <Wrench size={88} strokeWidth={1} />
                <div className="art-ring" />
                <span>CARE / 360°</span>
              </div>
            </section>
            <ContactSection navigate={navigate} />
          </motion.main>
        )}

        {!isStaffUser && page === "products" && (
          <motion.main
            key="products"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <div className="page-heading">
              <div className="eyebrow">
                <span className="eyebrow-dot" /> BỘ SƯU TẬP 2025—2026
              </div>
              <h1>
                Tìm chiếc xe
                <br />
                <em>đúng chất bạn.</em>
              </h1>
              <p>Khám phá những mẫu xe được tuyển chọn kỹ lưỡng.</p>
            </div>
            <div className="product-tools">
              <div className="search-box">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên xe..."
                />
              </div>
              <div className="filter-pills">
                {["Tất cả", "Xe máy", "Ô tô"].map((x) => (
                  <button
                    key={x}
                    className={filter === x ? "filter active" : "filter"}
                    onClick={() => setFilter(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <CarSection
              cars={cars.filter(
                (c) =>
                  (filter === "Tất cả" || c.type === filter) &&
                  c.name.toLowerCase().includes(search.toLowerCase()),
              )}
              cart={cart}
              navigate={navigate}
              addToCart={addToCart}
              onSelect={setSelectedProduct}
            />
            <div className="section-pad accessories-section">
              <div className="section-title">
                <div>
                  <div className="eyebrow">
                    <span className="eyebrow-dot" /> PHỤ KIỆN & PHỤ TÙNG
                  </div>
                  <h2>Nâng cấp trải nghiệm.</h2>
                </div>
                <span className="muted">
                  {String(accessories.length).padStart(2, "0")} SẢN PHẨM
                </span>
              </div>
              <div className="product-grid">
                {accessories.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    inCart={cart.some((x) => x.id === item.id)}
                    addToCart={addToCart}
                    onSelect={setSelectedProduct}
                  />
                ))}
              </div>
            </div>
          </motion.main>
        )}

        {!isStaffUser && page === "accessories" && (
          <motion.main
            key="accessories"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <div className="page-heading">
              <div className="eyebrow">
                <span className="eyebrow-dot" /> PHỤ TÙNG & PHỤ KIỆN
              </div>
              <h1>
                Chi tiết tạo nên
                <br />
                <em>khác biệt.</em>
              </h1>
              <p>
                Sản phẩm chọn lọc giúp chiếc xe của bạn luôn ở trạng thái tốt
                nhất.
              </p>
            </div>
            <div className="section-pad accessories-section">
              <div className="product-grid">
                {accessories.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    inCart={cart.some((x) => x.id === item.id)}
                    addToCart={addToCart}
                    onSelect={setSelectedProduct}
                  />
                ))}
              </div>
            </div>
          </motion.main>
        )}

        {!isStaffUser && page === "service" && (
          <motion.main
            key="service"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <ServicePage user={user} openAuth={openAuth} />
          </motion.main>
        )}

        {isStaffUser && user.role !== "admin" && (
          <motion.main
            key="staff-worker"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <Staff user={user} onProductAdded={fetchProducts} />
          </motion.main>
        )}

        {isStaffUser && user.role === "admin" && (
          <motion.main
            key="staff-admin"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <Staff user={user} onProductAdded={fetchProducts} />
            <AdminProductManager user={user} onProductAdded={fetchProducts} />
          </motion.main>
        )}

        {!isStaffUser && page === "cart" && (
          <motion.main
            key="cart"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <CartPage
              cart={cart}
              cartTotal={cartTotal}
              updateQty={updateQty}
              removeFromCart={removeFromCart}
              clearCart={clearCart}
              navigate={navigate}
              user={user}
              openAuth={openAuth}
              setNotice={setNotice}
              persistCart={persistCart}
            />
          </motion.main>
        )}

        {!isStaffUser && page === "contact" && (
          <motion.main
            key="contact"
            className="page inner-page"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
          >
            <ContactSection navigate={navigate} standalone />
          </motion.main>
        )}
      </AnimatePresence>

      <footer className="site-footer">
        <div className="footer-brand">
          <span className="brand-mark">
            <i />
            <i />
          </span>
          <strong>NEURAL AUTO</strong>
        </div>
        <span>© 2026 Neural Auto. Drive beyond the ordinary.</span>
        {!isStaffUser && (
          <div className="footer-links">
            <button onClick={() => navigate("products")}>Sản phẩm</button>
            <button onClick={() => navigate("service")}>Dịch vụ</button>
            <button onClick={() => navigate("contact")}>Liên hệ</button>
          </div>
        )}
      </footer>

      <AnimatePresence>
        {authOpen && (
          <AuthModal
            mode={authMode}
            setMode={setAuthMode}
            onClose={() => setAuthOpen(false)}
            onSubmit={handleAuth}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={(item) => {
              addToCart(item);
              setSelectedProduct(null);
            }}
            onBookService={() => {
              setSelectedProduct(null);
              navigate("service");
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notice && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <CheckCircle2 size={18} />
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {!isStaffUser && cartCount > 0 && page !== "cart" && (
        <button
          className="cart-float"
          onClick={() => navigate("cart")}
          aria-label="Mở giỏ hàng"
        >
          <ShoppingBag size={18} />
          <span>{cartCount}</span>
        </button>
      )}
    </div>
  );
}

function CarSection({ cars: items, cart = [], navigate, addToCart, onSelect }) {
  return (
    <section className="section-pad car-section">
      <div className="section-title">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> ĐƯỢC QUAN TÂM
          </div>
          <h2>Những mẫu xe nổi bật.</h2>
        </div>
        <button className="text-link" onClick={() => navigate("products")}>
          Xem tất cả <ArrowUpRight size={17} />
        </button>
      </div>
      <div className="product-grid">
        {items.map((car) => {
          const inCart = cart.some((x) => x.id === car.id);
          const specPills = [
            car.engine,
            car.transmission,
            car.seats || car.power,
          ].filter((v) => v && v !== "Đang cập nhật");

          return (
            <article
              className="product-card dl-card"
              key={car.id}
              onClick={() => onSelect?.(car)}
            >
              <div className="dl-card-media">
                <img src={car.image} alt={car.name} />
                <div className="dl-card-fade" />
                <span className="dl-card-badge">
                  <i />
                  {car.tag}
                </span>
                <button
                  type="button"
                  className={`dl-bookmark-btn ${inCart ? "saved" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart(car);
                  }}
                  aria-label={`Lưu ${car.name} vào danh sách quan tâm`}
                  title="Thêm vào giỏ hàng"
                >
                  <Bookmark size={17} fill={inCart ? "currentColor" : "none"} />
                </button>
              </div>

              <div className="dl-card-body">
                <div className="dl-card-meta">
                  {(car.brand || car.type || "NEURAL AUTO").toUpperCase()}{" "}
                  <span>•</span> {car.year}
                </div>
                <h3 className="dl-card-title">{car.name}</h3>

                <div className="dl-pill-row">
                  {specPills.length > 0 ? (
                    specPills.map((pill, idx) => (
                      <span className="dl-spec-pill" key={idx}>
                        {pill}
                      </span>
                    ))
                  ) : (
                    <span className="dl-spec-pill">{car.spec}</span>
                  )}
                </div>

                <div className="dl-card-footer">
                  <strong className="dl-card-price">{car.price}</strong>
                  <button
                    type="button"
                    className="dl-detail-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect?.(car);
                    }}
                  >
                    Xem chi tiết <ArrowUpRight size={16} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {items.length === 0 && (
        <p className="empty-state">
          Không tìm thấy mẫu xe phù hợp. Hãy thử từ khóa khác.
        </p>
      )}
    </section>
  );
}

function ProductCard({ item, inCart = false, addToCart, onSelect }) {
  return (
    <article className="product-card dl-card" onClick={() => onSelect?.(item)}>
      <div className="dl-card-media">
        <img src={item.image} alt={item.name} />
        <div className="dl-card-fade" />
        <span className="dl-card-badge">
          <i />
          {item.category}
        </span>
        <button
          type="button"
          className={`dl-bookmark-btn ${inCart ? "saved" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            addToCart(item);
          }}
          aria-label={`Thêm ${item.name} vào giỏ`}
          title="Thêm vào giỏ hàng"
        >
          <Bookmark size={17} fill={inCart ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="dl-card-body">
        <div className="dl-card-meta">
          NEURAL AUTO <span>•</span> PARTS
        </div>
        <h3 className="dl-card-title">{item.name}</h3>

        <div className="dl-pill-row">
          <span className="dl-spec-pill">{item.category}</span>
          {item.sku && <span className="dl-spec-pill">{item.sku}</span>}
          <span className="dl-spec-pill">
            {item.stock > 0 ? `Còn ${item.stock}` : "Chính hãng"}
          </span>
        </div>

        <div className="dl-card-footer">
          <strong className="dl-card-price">{item.price}</strong>
          <button
            type="button"
            className="dl-detail-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(item);
            }}
          >
            Xem chi tiết <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

function ProductDetailModal({ product, onClose, onAddToCart, onBookService }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const isCar = product.kind === "car";

  const rawDesc =
    product.description ||
    "Chưa có mô tả chi tiết cho sản phẩm này. Liên hệ showroom Neural Auto để được tư vấn trực tiếp.";
  const descLines = rawDesc.split("\n").filter((l) => l.trim() !== "");
  const descHeadline =
    descLines.length > 1
      ? descLines[0]
      : `${product.brand || "Neural Auto"} — ${product.name}`;
  const descParagraph =
    descLines.length > 1 ? descLines.slice(1).join("\n") : rawDesc;

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="product-detail-modal dl-modal"
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.28, ease }}
      >
        <div className="dl-modal-banner">
          <img src={product.image} alt={product.name} />
          <div className="dl-modal-banner-overlay" />

          <button
            type="button"
            className="dl-modal-close"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={19} />
          </button>

          <div className="dl-modal-hero-info">
            <div className="dl-modal-eyebrow">
              <span className="dl-red-dot" />
              {isCar
                ? `${product.brand}  •  ${product.type}  •  ${product.year}`
                : `PHỤ TÙNG CHÍNH HÃNG  •  ${product.category}`}
            </div>

            <h2 className="dl-modal-title">{product.name}</h2>
            <div className="dl-modal-price">{product.price}</div>

            {product.shortDescription && (
              <p className="dl-modal-subtitle">{product.shortDescription}</p>
            )}
          </div>
        </div>

        <div className="dl-modal-content">
          {isCar ? (
            <div className="dl-bento-grid">
              <div className="dl-bento-item">
                <Gauge size={20} />
                <div>
                  <span>Động cơ</span>
                  <strong>{product.engine}</strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <Cog size={20} />
                <div>
                  <span>Hộp số</span>
                  <strong>{product.transmission}</strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <Fuel size={20} />
                <div>
                  <span>Nhiên liệu</span>
                  <strong>{product.fuel}</strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <Users size={20} />
                <div>
                  <span>Số chỗ ngồi</span>
                  <strong>{product.seats}</strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <ShieldCheck size={20} />
                <div>
                  <span>Lái thử</span>
                  <strong>
                    {product.testRide
                      ? "Hỗ trợ tại showroom"
                      : "Liên hệ tư vấn"}
                  </strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <Layers size={20} />
                <div>
                  <span>Mã phiên bản</span>
                  <strong>{product.sku || "Tiêu chuẩn"}</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="dl-bento-grid">
              <div className="dl-bento-item">
                <Tag size={20} />
                <div>
                  <span>Mã SKU</span>
                  <strong>{product.sku || "Đang cập nhật"}</strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <ShieldCheck size={20} />
                <div>
                  <span>Tình trạng kho</span>
                  <strong>
                    {product.stock > 0
                      ? `Còn hàng (${product.stock})`
                      : "Liên hệ đặt trước"}
                  </strong>
                </div>
              </div>
              <div className="dl-bento-item">
                <Layers size={20} />
                <div>
                  <span>Danh mục</span>
                  <strong>{product.category}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="dl-desc-section">
            <h4>Mô tả chi tiết</h4>
            <div className="dl-desc-highlight">{descHeadline}</div>
            <p>{descParagraph}</p>
          </div>

          <div className="dl-modal-actions">
            <button
              type="button"
              className="dl-btn-primary"
              onClick={() => onAddToCart(product)}
            >
              <ShoppingBag size={17} />
              {isCar ? "Thêm vào giỏ hàng" : "Thêm vào giỏ hàng"}
            </button>
            <button
              type="button"
              className="dl-btn-secondary"
              onClick={onBookService}
            >
              <CalendarDays size={17} />
              {isCar ? "Đặt lịch lái thử" : "Đặt lịch lắp đặt"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ServicePage({ user, openAuth }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();

    if (!user?.user_id || user.role !== "customer") {
      setError("Vui lòng đăng nhập tài khoản khách hàng trước khi đặt lịch!");
      return;
    }

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    setError("");
    setSent(false);

    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_id: user.user_id,
          customer_phone: data.phone,
          car: data.car,
          service: data.service,
          date: data.date,
          note: data.note,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Đặt lịch thất bại!");
      }

      setSent(true);
      form.reset();
    } catch (err) {
      console.error("Lỗi đặt lịch:", err);
      setError(err.message || "Không thể kết nối máy chủ!");
    }
  };

  return (
    <div className="service-page section-pad">
      <div className="page-heading">
        <div className="eyebrow">
          <span className="eyebrow-dot" /> NEURAL CARE
        </div>
        <h1>
          Chăm sóc xe,
          <br />
          <em>không gián đoạn.</em>
        </h1>
        <p>Đặt lịch bảo dưỡng hoặc kiểm tra xe chỉ trong vài bước.</p>
      </div>
      <div className="service-layout">
        <div className="service-benefits">
          <div className="service-benefit">
            <span>
              <CalendarDays />
            </span>
            <div>
              <strong>Lịch hẹn linh hoạt</strong>
              <p>Chọn thời gian phù hợp với lịch trình của bạn.</p>
            </div>
          </div>
          <div className="service-benefit">
            <span>
              <Wrench />
            </span>
            <div>
              <strong>Kỹ thuật viên chuyên nghiệp</strong>
              <p>Quy trình kiểm tra rõ ràng, tư vấn minh bạch.</p>
            </div>
          </div>
          <div className="service-benefit">
            <span>
              <ShieldCheck />
            </span>
            <div>
              <strong>Chăm sóc tận tâm</strong>
              <p>Thông tin lịch hẹn được lưu trên thiết bị của bạn.</p>
            </div>
          </div>
          {!user && (
            <div className="login-note">
              Đăng nhập để thuận tiện theo dõi thông tin khách hàng.{" "}
              <button onClick={() => openAuth("login")}>
                Đăng nhập <ArrowUpRight size={14} />
              </button>
            </div>
          )}
        </div>
        <form className="form-card" onSubmit={submit}>
          <h2>Thông tin đặt lịch</h2>
          <p>Chúng tôi sẽ liên hệ xác nhận lịch hẹn của bạn.</p>
          {sent && (
            <div className="success-note">
              <CheckCircle2 size={18} /> Đã gửi yêu cầu đặt lịch thành công!
            </div>
          )}
          {error && (
            <div className="success-note" style={{ color: "#dc2626" }}>
              {error}
            </div>
          )}
          <div className="form-grid">
            <label>
              Họ và tên
              <input
                required
                name="name"
                defaultValue={user?.name || ""}
                placeholder="Nguyễn Văn A"
              />
            </label>
            <label>
              Số điện thoại
              <input
                required
                name="phone"
                type="tel"
                defaultValue={user?.phone || ""}
                placeholder="09xx xxx xxx"
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                defaultValue={user?.email || ""}
                placeholder="email@example.com"
              />
            </label>
            <label>
              Dòng xe
              <input required name="car" placeholder="Tên xe / phiên bản" />
            </label>
            <label>
              Dịch vụ
              <select required name="service" defaultValue="">
                <option value="" disabled>
                  Chọn dịch vụ
                </option>
                <option>Bảo dưỡng định kỳ</option>
                <option>Kiểm tra động cơ</option>
                <option>Kiểm tra phanh & lốp</option>
                <option>Lắp đặt phụ kiện</option>
                <option>Khác</option>
              </select>
            </label>
            <label>
              Ngày mong muốn
              <input
                required
                name="date"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
              />
            </label>
            <label className="full-field">
              Ghi chú
              <textarea
                name="note"
                rows="3"
                placeholder="Mô tả tình trạng xe hoặc yêu cầu thêm..."
              />
            </label>
          </div>
          <button className="btn btn-dark submit-btn" type="submit">
            Gửi yêu cầu đặt lịch <ArrowUpRight size={16} />
          </button>
          <span className="form-privacy">
            Thông tin của bạn sẽ được bảo mật tuyệt đối.
          </span>
        </form>
      </div>
    </div>
  );
}

function ContactSection({ navigate, standalone = false }) {
  const [sent, setSent] = useState(false);
  return (
    <section
      className={`contact-section section-pad ${standalone ? "contact-standalone" : ""}`}
    >
      <div className="contact-copy">
        <div className="eyebrow">
          <span className="eyebrow-dot" /> KẾT NỐI VỚI CHÚNG TÔI
        </div>
        <h2>
          Bắt đầu hành trình
          <br />
          <em>của riêng bạn.</em>
        </h2>
        <p>
          Đội ngũ Neural Auto sẵn sàng tư vấn mẫu xe, phụ tùng và dịch vụ phù
          hợp.
        </p>
        <div className="contact-details">
          <div>
            <Phone size={17} />
            <span>1900 2026</span>
          </div>
          <div>
            <Mail size={17} />
            <span>hello@neuralauto.vn</span>
          </div>
          <div>
            <MapPin size={17} />
            <span>Showroom Neural Auto, TP. Hồ Chí Minh</span>
          </div>
        </div>
        <button className="btn btn-dark" onClick={() => navigate("service")}>
          Đặt lịch tư vấn <ArrowUpRight size={16} />
        </button>
      </div>
      <form
        className="contact-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const d = Object.fromEntries(new FormData(form));
          try {
            const res = await fetch("/api/consultations", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                customer_name: d.name,
                customer_phone: d.phone,
                customer_email: d.email,
                message: d.msg,
              }),
            });
            if (!res.ok) throw new Error("Gửi thất bại");
            mut("leads", (a) => [
              {
                id: uid(),
                name: d.name,
                phone: d.phone || d.email,
                car: "",
                status: "Mới",
                owner: "",
                src: "Liên hệ web",
                note: d.msg,
                date: new Date().toISOString().slice(0, 10),
              },
              ...a,
            ]);
            setSent(true);
            form.reset();
          } catch (err) {
            alert(err.message);
          }
        }}
      >
        <h3>Gửi lời nhắn</h3>
        <p>Để lại thông tin, chúng tôi sẽ liên hệ bạn.</p>
        {sent && (
          <div className="success-note">
            <CheckCircle2 size={18} /> Gửi thông tin thành công!
          </div>
        )}
        <label>
          Họ và tên
          <input required name="name" placeholder="Tên của bạn" />
        </label>
        <label>
          Số điện thoại
          <input name="phone" type="tel" placeholder="09xx xxx xxx" />
        </label>
        <label>
          Email liên hệ
          <input
            required
            name="email"
            type="email"
            placeholder="email@example.com"
          />
        </label>
        <label>
          Nội dung
          <textarea
            required
            name="msg"
            rows="4"
            placeholder="Bạn đang quan tâm điều gì?"
          />
        </label>
        <button className="btn btn-dark submit-btn">
          Gửi tin nhắn <ArrowUpRight size={16} />
        </button>
      </form>
    </section>
  );
}

function AuthModal({ mode, setMode, onClose, onSubmit }) {
  const emptyErrors = {
    form: "",
    identifier: "",
    name: "",
    phone: "",
    email: "",
    password: "",
  };

  const [errors, setErrors] = useState(emptyErrors);
  const identifierRef = useRef(null);
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    setErrors({
      form: "",
      identifier: "",
      name: "",
      phone: "",
      email: "",
      password: "",
    });
  }, [mode]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    const trimmedPassword = password.trim();

    if (mode === "login") {
      const identifier = String(form.get("identifier") || "").trim();

      if (!identifier && !trimmedPassword) {
        setErrors({
          ...emptyErrors,
          form: "Vui lòng nhập tài khoản và mật khẩu",
        });
        identifierRef.current?.focus();
        return;
      }

      if (!identifier) {
        setErrors({
          ...emptyErrors,
          identifier: "Vui lòng nhập số điện thoại hoặc email",
        });
        identifierRef.current?.focus();
        return;
      }

      if (!trimmedPassword) {
        setErrors({
          ...emptyErrors,
          password: "Vui lòng nhập mật khẩu",
        });
        passwordRef.current?.focus();
        return;
      }

      setErrors(emptyErrors);
      onSubmit(e);
      return;
    }

    // Chế độ đăng ký
    const name = String(form.get("name") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    const email = String(form.get("email") || "").trim();

    if (!name && !phone && !email && !trimmedPassword) {
      setErrors({
        ...emptyErrors,
        form: "Vui lòng nhập đầy đủ thông tin đăng ký",
      });
      nameRef.current?.focus();
      return;
    }

    const nextErrors = { ...emptyErrors };

    if (!name) {
      nextErrors.name = "Vui lòng nhập họ và tên";
    }

    if (!phone) {
      nextErrors.phone = "Vui lòng nhập số điện thoại";
    } else if (!/^\d{10}$/.test(phone)) {
      nextErrors.phone = "Số điện thoại phải gồm đúng 10 chữ số";
    }

    if (!email) {
      nextErrors.email = "Vui lòng nhập email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Email không đúng định dạng";
    }

    if (!trimmedPassword) {
      nextErrors.password = "Vui lòng nhập mật khẩu";
    } else if (trimmedPassword.length < 6) {
      nextErrors.password = "Mật khẩu phải có ít nhất 6 ký tự";
    }

    const firstInvalidField = ["name", "phone", "email", "password"].find(
      (field) => nextErrors[field],
    );

    if (firstInvalidField) {
      setErrors(nextErrors);
      const refMap = {
        name: nameRef,
        phone: phoneRef,
        email: emailRef,
        password: passwordRef,
      };
      refMap[firstInvalidField].current?.focus();
      return;
    }

    setErrors(emptyErrors);
    onSubmit(e);
  };

  const clearError = (field) => {
    setErrors((prev) =>
      prev.form || prev[field] ? { ...prev, form: "", [field]: "" } : prev,
    );
  };

  const errorTextStyle = {
    display: "block",
    color: "#dc2626",
    fontSize: "13px",
    fontWeight: 500,
    marginTop: "6px",
  };

  const hasError = (field) => Boolean(errors.form || errors[field]);

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="auth-modal"
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.3, ease }}
      >
        <button className="modal-close" onClick={onClose}>
          <X size={19} />
        </button>
        <div className="modal-brand">
          <span className="brand-mark">
            <i />
            <i />
          </span>
          <strong>NEURAL AUTO</strong>
        </div>
        <div className="eyebrow">
          <span className="eyebrow-dot" /> KHÁCH HÀNG NEURAL
        </div>
        <h2>
          {mode === "login" ? "Chào mừng trở lại." : "Bắt đầu hành trình."}
        </h2>
        <p>
          {mode === "login"
            ? "Đăng nhập để tiếp tục trải nghiệm."
            : "Tạo tài khoản để kết nối với Neural Auto."}
        </p>
        <form onSubmit={handleFormSubmit} noValidate>
          {mode === "login" ? (
            <label>
              Số điện thoại hoặc Email
              <input
                ref={identifierRef}
                name="identifier"
                required
                type="text"
                placeholder="Nhập SĐT (0912...) hoặc email@example.com"
                onChange={() => clearError("identifier")}
                style={
                  hasError("identifier")
                    ? { borderBottomColor: "#dc2626" }
                    : undefined
                }
              />
              {errors.identifier && (
                <span style={errorTextStyle}>{errors.identifier}</span>
              )}
            </label>
          ) : (
            <>
              <label>
                Họ và tên
                <input
                  ref={nameRef}
                  name="name"
                  required
                  placeholder="Nguyễn Văn A"
                  onChange={() => clearError("name")}
                  style={
                    hasError("name")
                      ? { borderBottomColor: "#dc2626" }
                      : undefined
                  }
                />
                {errors.name && (
                  <span style={errorTextStyle}>{errors.name}</span>
                )}
              </label>
              <label>
                Số điện thoại
                <input
                  ref={phoneRef}
                  name="phone"
                  required
                  type="tel"
                  pattern="\d{10}"
                  title="Vui lòng nhập đúng 10 chữ số"
                  placeholder="Ví dụ: 0912345678"
                  maxLength="10"
                  onChange={() => clearError("phone")}
                  style={
                    hasError("phone")
                      ? { borderBottomColor: "#dc2626" }
                      : undefined
                  }
                />
                {errors.phone && (
                  <span style={errorTextStyle}>{errors.phone}</span>
                )}
              </label>
              <label>
                Email
                <input
                  ref={emailRef}
                  name="email"
                  required
                  type="email"
                  placeholder="email@example.com"
                  onChange={() => clearError("email")}
                  style={
                    hasError("email")
                      ? { borderBottomColor: "#dc2626" }
                      : undefined
                  }
                />
                {errors.email && (
                  <span style={errorTextStyle}>{errors.email}</span>
                )}
              </label>
            </>
          )}
          <label>
            Mật khẩu
            <input
              ref={passwordRef}
              name="password"
              required
              type="password"
              minLength="6"
              placeholder="Ít nhất 6 ký tự"
              onChange={() => clearError("password")}
              style={
                hasError("password")
                  ? { borderBottomColor: "#dc2626" }
                  : undefined
              }
            />
            {errors.password && (
              <span style={errorTextStyle}>{errors.password}</span>
            )}
          </label>
          {errors.form && (
            <div
              role="alert"
              style={{
                color: "#dc2626",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
                padding: "10px 12px",
                margin: "4px 0",
                fontSize: "13.5px",
                fontWeight: 500,
              }}
            >
              {errors.form}
            </div>
          )}
          <button type="submit" className="btn btn-dark submit-btn">
            {mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}{" "}
            <ArrowUpRight size={16} />
          </button>
        </form>
        <div className="auth-switch">
          {mode === "login" ? "Chưa có tài khoản?" : "Bạn đã có tài khoản?"}{" "}
          <button
            onClick={() => setMode(mode === "login" ? "register" : "login")}
          >
            {mode === "login" ? "Đăng ký ngay" : "Đăng nhập"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function CartPage({
  cart,
  updateQty,
  removeFromCart,
  clearCart,
  navigate,
  user,
  openAuth,
  setNotice,
  persistCart,
}) {
  const [phone, setPhone] = useState(user?.phone || "");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [note, setNote] = useState("");
  const [qrOrders, setQrOrders] = useState([]);
  const [paymentSuccessInfo, setPaymentSuccessInfo] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedIds, setSelectedIds] = useState(() => cart.map((x) => x.id));
  const [pendingCheckoutIds, setPendingCheckoutIds] = useState([]);
  const prevCartIdsRef = useRef(new Set(cart.map((x) => x.id)));

  const draftRef = useRef({ key: "", orders: [], createdAt: 0 });
  const DRAFT_TTL_MS = 15 * 60 * 1000;

  const buildDraftKey = (items, phoneVal, noteVal, method) =>
    JSON.stringify({
      method,
      phone: phoneVal.trim(),
      note: noteVal.trim(),
      items: items
        .map((x) => ({
          id: x.id,
          qty: x.qty || 1,
          price: parsePrice(x.price),
        }))
        .sort((a, b) => String(a.id).localeCompare(String(b.id))),
    });

  useEffect(() => {
    if (user?.phone) setPhone(user.phone);
  }, [user]);

  useEffect(() => {
    const currentIds = new Set(cart.map((x) => x.id));
    setSelectedIds((prev) => {
      const kept = prev.filter((id) => currentIds.has(id));
      const newlyAdded = cart
        .filter((x) => !prevCartIdsRef.current.has(x.id))
        .map((x) => x.id);
      return [...new Set([...kept, ...newlyAdded])];
    });
    prevCartIdsRef.current = currentIds;
  }, [cart]);

  const fmt = (n) => Number(n || 0).toLocaleString("vi-VN") + "₫";
  const parsePrice = (p) =>
    typeof p === "number"
      ? p
      : Number(String(p || "0").replace(/[^\d]/g, "")) || 0;

  const selectedCart = cart.filter((item) => selectedIds.includes(item.id));
  const selectedQty = selectedCart.reduce((s, x) => s + (x.qty || 1), 0);
  const selectedTotal = selectedCart.reduce(
    (s, x) => s + parsePrice(x.price) * (x.qty || 1),
    0,
  );
  const isAllSelected = cart.length > 0 && selectedIds.length === cart.length;

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds(isAllSelected ? [] : cart.map((x) => x.id));
  };

  const removeSelected = () => {
    if (!selectedIds.length) return;
    persistCart(cart.filter((x) => !selectedIds.includes(x.id)));
    setSelectedIds([]);
    setNotice("Đã xoá các sản phẩm đã chọn khỏi giỏ hàng");
    setTimeout(() => setNotice(""), 2400);
  };

  const checkout = async () => {
    if (!cart.length || submitting) return;
    if (!selectedCart.length) {
      setNotice("Vui lòng tích chọn ít nhất 1 sản phẩm để đặt hàng!");
      setTimeout(() => setNotice(""), 2600);
      return;
    }

    if (!user) {
      openAuth("login");
      setNotice("Vui lòng đăng nhập để đặt hàng");
      setTimeout(() => setNotice(""), 2600);
      return;
    }

    const cleanPhone = (phone || user.phone || "").trim();
    if (!cleanPhone) {
      setNotice("Vui lòng nhập số điện thoại nhận hàng!");
      setTimeout(() => setNotice(""), 2600);
      return;
    }

    // Nếu chọn QR và giỏ/SĐT/ghi chú không đổi thì mở lại đơn nháp cũ, không tạo thêm đơn mới
    const currentKey = buildDraftKey(
      selectedCart,
      cleanPhone,
      note,
      paymentMethod,
    );
    if (
      paymentMethod === "bank_transfer" &&
      draftRef.current.orders.length > 0 &&
      draftRef.current.key === currentKey &&
      Date.now() - draftRef.current.createdAt < DRAFT_TTL_MS
    ) {
      setPendingCheckoutIds([...selectedIds]);
      setQrOrders(draftRef.current.orders);
      setNotice("Đang mở lại mã QR thanh toán");
      setTimeout(() => setNotice(""), 2500);
      return;
    }

    setSubmitting(true);
    try {
      const orderItems = selectedCart.map((item) => ({
        variant_id:
          item.itemType === "vehicle" || item.spec
            ? item.variantId || null
            : null,
        part_id:
          item.itemType === "spare_part" || (!item.spec && item.rawId)
            ? item.rawId || null
            : null,
        item_type: item.spec ? "vehicle" : "spare_part",
        name: item.name,
        sku: item.sku || null,
        unit_price: parsePrice(item.price),
        quantity: item.qty || 1,
      }));

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: user.user_id,
          customer_name: user.name,
          customer_phone: cleanPhone,
          customer_email: user.email || null,
          order_type: selectedCart.some((x) => x.spec)
            ? "vehicle"
            : "spare_part",
          payment_method: paymentMethod,
          is_draft: paymentMethod === "bank_transfer",
          items: orderItems,
          subtotal: selectedTotal,
          total_amount: selectedTotal,
          note: note.trim() || null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Đặt hàng thất bại!");
      }

      if (paymentMethod === "bank_transfer") {
        const createdOrders = data.orders?.length ? data.orders : [data];
        draftRef.current = {
          key: currentKey,
          orders: createdOrders,
          createdAt: Date.now(),
        };
        setPendingCheckoutIds([...selectedIds]);
        setQrOrders(createdOrders);
        setNotice("Vui lòng quét mã QR để hoàn tất đặt cọc");
      } else {
        draftRef.current = { key: "", orders: [], createdAt: 0 };
        persistCart(cart.filter((x) => !selectedIds.includes(x.id)));
        setSelectedIds([]);
        setNote("");
        setNotice("Đặt hàng thành công! Vui lòng thanh toán tại showroom.");
      }
    } catch (error) {
      console.error("Lỗi checkout:", error);
      setNotice(error.message);
    } finally {
      setSubmitting(false);
      setTimeout(() => setNotice(""), 3500);
    }
  };

  // và tránh mất đơn nếu webhook ngân hàng vừa bắn về sát lúc bấm Đóng
  const handleCloseQr = () => {
    setQrOrders([]);
    setPendingCheckoutIds([]);
    setNotice("Đóng mã QR. Chưa ghi nhận thanh toán đơn hàng .");
    setTimeout(() => setNotice(""), 3500);
  };

  const handleAllPaid = (paidMap) => {
    const paidList = Object.values(paidMap || {});
    const totalPaid = paidList.reduce(
      (sum, item) => sum + (Number(item.paid_amount) || 0),
      0,
    );
    const codes = paidList.map((item) => item.order_code).join(", ");

    draftRef.current = { key: "", orders: [], createdAt: 0 };
    persistCart(cart.filter((x) => !pendingCheckoutIds.includes(x.id)));
    setPendingCheckoutIds([]);
    setQrOrders([]);
    setNote("");
    setPaymentSuccessInfo({ codes, totalPaid });
    setNotice("Thanh toán thành công!");
    setTimeout(() => setNotice(""), 4000);
  };
  return (
    <div className="cart-page section-pad">
      <div className="page-heading">
        <div className="eyebrow">
          <span className="eyebrow-dot" /> GIỎ HÀNG
        </div>
        <h1>
          Sản phẩm bạn
          <br />
          quan tâm.
        </h1>
        <p>Tích chọn sản phẩm muốn mua, điều chỉnh số lượng rồi đặt hàng.</p>
        {paymentSuccessInfo && (
          <div
            style={{
              background: "#f0fdf4",
              border: "1px solid #86efac",
              borderRadius: "14px",
              padding: "18px 20px",
              marginBottom: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <CheckCircle2 size={28} color="#16a34a" />
              <div>
                <strong
                  style={{
                    display: "block",
                    fontSize: "16px",
                    color: "#15803d",
                  }}
                >
                  Thanh toán thành công!
                </strong>
                <span style={{ fontSize: "13.5px", color: "#166534" }}>
                  Mã đơn: <b>{paymentSuccessInfo.codes}</b> · Số tiền đã thanh
                  toán: <b>{fmt(paymentSuccessInfo.totalPaid)}</b>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPaymentSuccessInfo(null)}
              style={{
                border: "none",
                background: "transparent",
                color: "#166534",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Đóng
            </button>
          </div>
        )}
      </div>

      {!cart.length ? (
        <div className="cart-empty">
          <ShoppingBag size={36} />
          <h3>Giỏ hàng đang trống</h3>
          <p>Khám phá các mẫu xe và phụ tùng, rồi thêm vào giỏ quan tâm.</p>
          <button
            className="btn btn-primary"
            onClick={() => navigate("products")}
          >
            Xem sản phẩm
          </button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-list">
            {/* Thanh chọn tất cả */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 16px",
                background: "#f8fafc",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                marginBottom: "8px",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "14px",
                  margin: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  style={{
                    width: 17,
                    height: 17,
                    accentColor: "#18181b",
                    cursor: "pointer",
                  }}
                />
                <span>
                  Chọn tất cả ({selectedIds.length}/{cart.length} sản phẩm)
                </span>
              </label>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={removeSelected}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#dc2626",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Xoá đã chọn ({selectedIds.length})
                </button>
              )}
            </div>

            {cart.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              return (
                <article
                  className="cart-item"
                  key={item.id}
                  style={{
                    opacity: isSelected ? 1 : 0.65,
                    borderColor: isSelected ? "#18181b" : undefined,
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      paddingRight: "6px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectItem(item.id)}
                      aria-label={`Chọn ${item.name}`}
                      style={{
                        width: 18,
                        height: 18,
                        accentColor: "#18181b",
                        cursor: "pointer",
                      }}
                    />
                  </label>

                  <div className="cart-item-img">
                    <img src={item.image} alt={item.name} />
                  </div>
                  <div className="cart-item-info">
                    <div className="cart-item-type">
                      {item.type || item.category || "Sản phẩm"}
                      {item.year ? ` · ${item.year}` : ""}
                    </div>
                    <h3>{item.name}</h3>
                    {(item.spec || item.power) && (
                      <div className="spec-row">
                        {item.spec && <span>{item.spec}</span>}
                        {item.power && <span>{item.power}</span>}
                      </div>
                    )}
                    <strong className="cart-item-price">
                      {typeof item.price === "string"
                        ? item.price
                        : fmt(item.price)}
                    </strong>
                  </div>
                  <div className="cart-item-actions">
                    <div className="qty-control">
                      <button
                        aria-label="Giảm"
                        onClick={() => updateQty(item.id, -1)}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{item.qty || 1}</span>
                      <button
                        aria-label="Tăng"
                        onClick={() => updateQty(item.id, 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button
                      className="cart-remove"
                      onClick={() => removeFromCart(item.id)}
                      aria-label="Xoá"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="cart-item-line">
                    {fmt(parsePrice(item.price) * (item.qty || 1))}
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="cart-summary">
            <h3>Tóm tắt đặt hàng</h3>
            <div className="summary-row">
              <span>Sản phẩm đã chọn</span>
              <strong>{selectedQty}</strong>
            </div>
            <div className="summary-row total">
              <span>Tổng thanh toán</span>
              <strong>{fmt(selectedTotal)}</strong>
            </div>

            <div style={{ display: "grid", gap: 10, margin: "12px 0" }}>
              <label style={{ fontSize: 13 }}>
                Số điện thoại liên hệ *
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  style={{ width: "100%", marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: 13 }}>
                Phương thức thanh toán
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={{ width: "100%", marginTop: 4 }}
                >
                  <option value="bank_transfer">
                    Chuyển khoản ngân hàng (QR)
                  </option>
                  <option value="cash">Tiền mặt tại showroom</option>
                </select>
              </label>
              <label style={{ fontSize: 13 }}>
                Ghi chú đơn hàng
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Màu xe, thời gian nhận..."
                  style={{ width: "100%", marginTop: 4 }}
                />
              </label>
            </div>

            <button
              className="btn btn-primary full"
              onClick={checkout}
              disabled={submitting || selectedCart.length === 0}
            >
              {submitting
                ? "Đang xử lý..."
                : paymentMethod === "bank_transfer"
                  ? `Thanh toán chuyển khoản QR (${selectedCart.length})`
                  : `Xác nhận đặt hàng (${selectedCart.length})`}
            </button>
            <button
              className="btn btn-outline full"
              onClick={() => navigate("products")}
            >
              Tiếp tục xem xe
            </button>
            <button className="btn btn-ghost full" onClick={clearCart}>
              Xoá giỏ hàng
            </button>
          </aside>
        </div>
      )}

      {qrOrders.length > 0 && (
        <QrPaymentModal
          orders={qrOrders}
          defaultDepositPercent={20}
          onClose={handleCloseQr}
          onAllPaid={handleAllPaid}
        />
      )}
    </div>
  );
}
