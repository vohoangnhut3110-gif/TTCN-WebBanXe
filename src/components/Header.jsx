import {
  Menu as MenuIcon,
  X,
  UserRound,
  ShoppingBag,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useState } from "react";

const roleLabel = (role) => {
  if (role === "admin") return "Quản trị";
  if (role === "sales" || role === "sale") return "Bán hàng";
  if (role === "technician") return "Kỹ thuật";
  if (role === "accountant") return "Kế toán";
  if (role === "parts") return "Phụ tùng";
  return null;
};

export default function Header({
  page,
  navigate,
  user,
  openAuth,
  onLogout,
  cartCount,
  mobileMenu,
  setMobileMenu,
}) {
  const [userMenu, setUserMenu] = useState(false);

  const isStaff = Boolean(user && user.role && user.role !== "customer");

  const links = isStaff
    ? []
    : [
        { id: "home", label: "Trang chủ" },
        { id: "products", label: "Sản phẩm" },
        { id: "accessories", label: "Phụ tùng" },
        { id: "service", label: "Đặt lịch sửa chữa" },
        { id: "contact", label: "Liên hệ" },
      ];

  const handleUserClick = () => {
    if (!user) {
      openAuth("login");
      return;
    }
    setUserMenu((v) => !v);
  };

  const logout = () => {
    setUserMenu(false);
    onLogout?.();
  };

  return (
    <motion.header
      className="navbar"
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="nav-left">
        <button
          className="brand"
          onClick={() => navigate(isStaff ? "staff" : "home")}
          aria-label="Neural Auto trang chủ"
        >
          <span className="brand-mark">
            <i />
            <i />
          </span>
          <span className="brand-name">NEURAL AUTO</span>
        </button>
        <span className="nav-divider" />
        <span className="nav-edition">DRIVE BEYOND / 2026</span>
      </div>

      {!isStaff && (
        <nav className={mobileMenu ? "nav-links nav-open" : "nav-links"}>
          {links.map((link) => (
            <button
              key={link.id}
              className={page === link.id ? "nav-link active" : "nav-link"}
              onClick={() => {
                navigate(link.id);
                setMobileMenu(false);
              }}
            >
              {link.label}
            </button>
          ))}
        </nav>
      )}

      <div className="nav-actions">
        <div className="nav-user-wrap">
          <button
            className="nav-user"
            onClick={handleUserClick}
            aria-expanded={userMenu}
          >
            <span className="user-circle">
              <UserRound size={15} />
            </span>
            <span>{user ? user.name.split(" ")[0] : "Tài khoản"}</span>
            <ChevronDown size={12} className={userMenu ? "chev-open" : ""} />
          </button>

          <AnimatePresence>
            {user && userMenu && (
              <motion.div
                className="user-dropdown"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
              >
                <div className="user-dropdown-head">
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  {roleLabel(user.role) && (
                    <em className="role-badge">{roleLabel(user.role)}</em>
                  )}
                </div>
                <button type="button" className="logout-btn" onClick={logout}>
                  <LogOut size={15} />
                  Đăng xuất
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {!isStaff && (
          <>
            <button
              className="nav-cart"
              onClick={() => navigate("cart")}
              aria-label="Giỏ hàng"
            >
              <ShoppingBag size={17} />
              {cartCount > 0 && <span>{cartCount}</span>}
            </button>

            <button
              className="mobile-toggle"
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label="Mở menu"
            >
              {mobileMenu ? <X /> : <MenuIcon />}
            </button>
          </>
        )}
      </div>

      {userMenu && (
        <button
          className="user-menu-backdrop"
          aria-label="Đóng menu tài khoản"
          onClick={() => setUserMenu(false)}
        />
      )}
    </motion.header>
  );
}