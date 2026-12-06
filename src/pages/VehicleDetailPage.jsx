import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  Heart,
  PhoneCall,
  CheckCircle2,
  X,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { extractVehicleId, mapVehicleFromApi } from "../utils/vehicleMapper.js";

export default function VehicleDetailPage({
  cars = [],
  favorites = [],
  onToggleFavorite,
  onDeposit,
  user,
  setNotice,
}) {
  const { slug } = useParams();
  const routerNavigate = useNavigate();
  const location = useLocation();

  const [fetchedCar, setFetchedCar] = useState(null);
  const [loading, setLoading] = useState(false);
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultSent, setConsultSent] = useState(false);
  const [consultSubmitting, setConsultSubmitting] = useState(false);

  // Tìm xe từ danh sách đã tải ở App hoặc trích xuất ID để gọi API chi tiết
  const matchedCar = useMemo(() => {
    if (!slug || !cars.length) return null;
    const bySlug = cars.find((c) => c.slug === slug);
    if (bySlug) return bySlug;
    const extractedId = extractVehicleId(slug);
    return extractedId ? cars.find((c) => c.rawId === extractedId) : null;
  }, [cars, slug]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [slug]);

  useEffect(() => {
    if (matchedCar) {
      setFetchedCar(null);
      return;
    }
    const id = extractVehicleId(slug);
    if (!id) return;

    let ignore = false;
    setLoading(true);
    fetch("http://localhost:5000/api/cars")
      .then((res) => res.json())
      .then((list) => {
        if (ignore || !Array.isArray(list)) return;
        const found = list.find(
          (item) =>
            Number(item.vehicle_id) === Number(id) || item.slug === slug,
        );
        if (found) setFetchedCar(mapVehicleFromApi(found));
      })
      .catch((err) => console.error("Lỗi tải chi tiết sản phẩm:", err))
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [matchedCar, slug]);

  const vehicle = matchedCar || fetchedCar;
  const isFavorite = vehicle ? favorites.includes(vehicle.id) : false;

  // Quay lại trang danh sách và giữ nguyên trạng thái bộ lọc
  const handleBack = () => {
    const savedSearch = location.state?.fromSearch || "";
    routerNavigate(`/san-pham${savedSearch}`);
  };

  // Gửi yêu cầu tư vấn về API /api/consultations hiện có
  const handleConsultSubmit = async (e) => {
    e.preventDefault();
    if (!vehicle || consultSubmitting) return;
    const form = e.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    setConsultSubmitting(true);
    try {
      const res = await fetch("http://localhost:5000/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: user?.user_id || null,
          vehicle_id: vehicle.rawId,
          request_type: "buy_vehicle",
          customer_name: formData.name,
          customer_phone: formData.phone,
          customer_email: formData.email || null,
          message: `[Tư vấn xe ${vehicle.name} - ${vehicle.variantName}] ${formData.message || ""}`,
        }),
      });
      if (!res.ok) throw new Error("Không thể gửi yêu cầu tư vấn lúc này.");
      setConsultSent(true);
      form.reset();
      setNotice?.(`Đã gửi yêu cầu tư vấn mẫu xe ${vehicle.name}`);
      setTimeout(() => setNotice?.(""), 3000);
    } catch (err) {
      setNotice?.(err.message);
      setTimeout(() => setNotice?.(""), 3000);
    } finally {
      setConsultSubmitting(false);
    }
  };

  if (loading && !vehicle) {
    return (
      <div className="vdp-wrapper">
        <div className="vdp-state-box">Đang tải thông tin sản phẩm...</div>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="vdp-wrapper">
        <div className="vdp-state-box">
          <h2>Không tìm thấy thông tin xe</h2>
          <p>Mẫu xe bạn tìm không tồn tại hoặc đã ngừng kinh doanh.</p>
          <button type="button" className="vdp-back-pill" onClick={handleBack}>
            <ChevronLeft size={16} /> Quay lại danh sách xe
          </button>
        </div>
      </div>
    );
  }

  const isMoto = vehicle.vehicleCategory === "motorcycle";
  const isSold = vehicle.statusKey === "sold";
  const watermarkText = (vehicle.brand || vehicle.name)
    .split(" ")[0]
    .toUpperCase();

  return (
    <div className="vdp-wrapper">
      {/* Thanh điều hướng phụ phía trên */}
      <div className="vdp-top-nav">
        <button type="button" className="vdp-back-pill" onClick={handleBack}>
          <ChevronLeft size={16} />
          <span>Quay lại danh sách xe</span>
        </button>

        <div className="vdp-breadcrumb">
          <span>Sản phẩm</span>
          <span>/</span>
          <span>{vehicle.type}</span>
          <span>/</span>
          <strong>{vehicle.name}</strong>
        </div>
      </div>

      {/* KHUNG CHÍNH 2 CỘT CHUẨN HÌNH THAM KHẢO SỐ 2 */}
      <motion.div
        className="vdp-showcase-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Nút tròn quay lại nằm ngay đường chia giữa 2 cột giống Hình 2 */}
        <button
          type="button"
          className="vdp-center-back-btn"
          onClick={handleBack}
          aria-label="Quay lại danh sách sản phẩm"
          title="Quay lại danh sách sản phẩm"
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>

        {/* CỘT TRÁI: NỀN XANH NAVY ĐẬM - THÔNG TIN CHI TIẾT */}
        <aside className="vdp-left-navy">
          {/* 1. Thông tin tổng quan */}
          <div className="vdp-overview-head">
            <span className="vdp-status-chip">{vehicle.statusLabel}</span>
            <h2 className="vdp-navy-title">{vehicle.name}</h2>
            <p className="vdp-navy-sub">
              Phiên bản: <strong>{vehicle.variantName}</strong> · Năm SX:{" "}
              <strong>{vehicle.year}</strong>
            </p>
          </div>

          {/* 2. Hiệu suất và vận hành */}
          <div className="vdp-spec-group">
            <h3>HIỆU SUẤT & VẬN HÀNH</h3>
            <ul>
              <li>
                <span>Công suất động cơ</span>
                <strong>{vehicle.horsepower}</strong>
              </li>
              <li>
                <span>Mô-men xoắn</span>
                <strong>{vehicle.torque}</strong>
              </li>
              <li>
                <span>Tốc độ tối đa</span>
                <strong>{vehicle.topSpeed}</strong>
              </li>
              {!isMoto && (
                <li>
                  <span>Khả năng tăng tốc</span>
                  <strong>{vehicle.acceleration}</strong>
                </li>
              )}
              <li>
                <span>Mức tiêu hao nhiên liệu</span>
                <strong>{vehicle.fuelConsumption}</strong>
              </li>
            </ul>
          </div>

          {/* 3. Hệ thống phanh */}
          <div className="vdp-spec-group">
            <h3>HỆ THỐNG PHANH</h3>
            <ul>
              <li>
                <span>Phanh trước</span>
                <strong>{vehicle.frontBrake}</strong>
              </li>
              <li>
                <span>Phanh sau</span>
                <strong>{vehicle.rearBrake}</strong>
              </li>
              <li>
                <span>Công nghệ hỗ trợ phanh</span>
                <strong>{vehicle.brakeTech}</strong>
              </li>
            </ul>
          </div>

          {/* 4. Giá bán */}
          <div className="vdp-spec-group vdp-price-group">
            <h3>GIÁ BÁN</h3>
            <ul>
              <li>
                <span>Giá niêm yết</span>
                <strong className={vehicle.hasPromo ? "vdp-strike-price" : ""}>
                  {vehicle.retailPriceFormatted}
                </strong>
              </li>
              <li>
                <span>Giá bán hiện tại</span>
                <strong className="vdp-highlight-price">{vehicle.price}</strong>
              </li>
              {vehicle.hasPromo && (
                <li>
                  <span>Giá khuyến mãi</span>
                  <strong className="vdp-promo-price">
                    {vehicle.salePriceFormatted}
                  </strong>
                </li>
              )}
              {vehicle.depositFormatted && (
                <li>
                  <span>Mức đặt cọc tiêu chuẩn</span>
                  <strong>{vehicle.depositFormatted}</strong>
                </li>
              )}
            </ul>
          </div>

          {/* 5. Nút PRE-ORDER / ĐẶT CỌC giống Hình 2 */}
          <div className="vdp-navy-cta">
            <button
              type="button"
              className="vdp-preorder-btn"
              disabled={isSold}
              onClick={() => onDeposit?.(vehicle)}
            >
              {isSold ? "ĐÃ BÁN" : "ĐẶT CỌC / PRE-ORDER"}
            </button>
          </div>
        </aside>

        {/* CỘT PHẢI: NỀN TRẮNG - HÌNH ẢNH LỚN + WATERMARK + 4 THÔNG SỐ NỔI BẬT */}
        <section className="vdp-right-white">
          <div className="vdp-right-header">
            <div>
              <h1 className="vdp-right-title">{vehicle.name}</h1>
              <p className="vdp-right-variant">
                {vehicle.variantName} · {vehicle.brand} ({vehicle.year})
              </p>
            </div>

            <div className="vdp-right-actions">
              <button
                type="button"
                className={`vdp-action-icon-btn ${isFavorite ? "is-fav" : ""}`}
                onClick={() => onToggleFavorite?.(vehicle)}
                aria-label="Yêu thích"
              >
                <Heart
                  size={18}
                  fill={isFavorite ? "#D40000" : "none"}
                  color={isFavorite ? "#D40000" : "#171717"}
                />
                <span>{isFavorite ? "Đã thích" : "Yêu thích"}</span>
              </button>

              <button
                type="button"
                className="vdp-consult-btn"
                onClick={() => {
                  setConsultSent(false);
                  setConsultOpen(true);
                }}
              >
                <PhoneCall size={16} />
                <span>Liên hệ tư vấn</span>
              </button>
            </div>
          </div>

          {/* Khu vực trưng bày ảnh trung tâm + Watermark nền */}
          <div className="vdp-stage">
            <span className="vdp-watermark" aria-hidden="true">
              {watermarkText}
            </span>
            <motion.img
              key={vehicle.image}
              src={vehicle.image}
              alt={vehicle.name}
              className="vdp-hero-image"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>

          {/* 4 Cột thông số nổi bật phía dưới hình ảnh (giống Hình 2) */}
          <div className="vdp-four-metrics">
            <div className="vdp-metric-cell">
              <span>Horse Power</span>
              <strong>{vehicle.horsepower}</strong>
            </div>
            <div className="vdp-metric-cell">
              <span>Engine</span>
              <strong>{vehicle.engine}</strong>
            </div>
            <div className="vdp-metric-cell">
              <span>RPM</span>
              <strong>{vehicle.rpm}</strong>
            </div>
            <div className="vdp-metric-cell">
              <span>Cylinders</span>
              <strong>{vehicle.cylinders}</strong>
            </div>
          </div>
        </section>
      </motion.div>

      {/* BẢNG THÔNG SỐ KỸ THUẬT CHUYÊN BIỆT CHO Ô TÔ / XE MÁY (Yêu cầu mục 4) */}
      <section className="vdp-extra-section">
        <div className="vdp-extra-grid">
          <div className="vdp-spec-matrix-card">
            <div className="vdp-section-label">
              <ShieldCheck size={16} />
              <span>THÔNG SỐ KỸ THUẬT {isMoto ? "XE MÁY" : "Ô TÔ"}</span>
            </div>
            <div className="vdp-matrix-list">
              {vehicle.categorySpecificSpecs.map((item) => (
                <div className="vdp-matrix-item" key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="vdp-desc-card">
            <div className="vdp-section-label">
              <span>GIỚI THIỆU DÒNG XE</span>
            </div>
            <h3>
              {vehicle.name} — {vehicle.variantName}
            </h3>
            {vehicle.shortDescription && (
              <p className="vdp-lead-text">{vehicle.shortDescription}</p>
            )}
            <p className="vdp-body-text">
              {vehicle.description ||
                "Mẫu xe được kiểm định kỹ thuật toàn diện tại showroom Neural Auto. Hỗ trợ lái thử trực tiếp, tư vấn trả góp linh hoạt và bảo hành chính hãng."}
            </p>
          </div>
        </div>
      </section>

      {/* FORM ĐĂNG KÝ TƯ VẤN (Mở khi bấm "Liên hệ tư vấn") */}
      <AnimatePresence>
        {consultOpen && (
          <motion.div
            className="vdp-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) =>
              e.target === e.currentTarget && setConsultOpen(false)
            }
          >
            <motion.div
              className="vdp-consult-panel"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="vdp-consult-head">
                <div>
                  <span className="vdp-eyebrow">TƯ VẤN SẢN PHẨM</span>
                  <h3>{vehicle.name}</h3>
                  <p>{vehicle.price}</p>
                </div>
                <button
                  type="button"
                  className="vdp-close-btn"
                  onClick={() => setConsultOpen(false)}
                  aria-label="Đóng"
                >
                  <X size={18} />
                </button>
              </div>

              {consultSent ? (
                <div className="vdp-consult-success">
                  <CheckCircle2 size={28} />
                  <h4>Đã tiếp nhận yêu cầu tư vấn!</h4>
                  <p>
                    Chuyên viên tư vấn Neural Auto sẽ liên hệ với bạn trong thời
                    gian sớm nhất về mẫu xe <strong>{vehicle.name}</strong>.
                  </p>
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={() => setConsultOpen(false)}
                  >
                    Hoàn tất
                  </button>
                </div>
              ) : (
                <form
                  className="vdp-consult-form"
                  onSubmit={handleConsultSubmit}
                >
                  <label>
                    Họ và tên *
                    <input
                      required
                      name="name"
                      defaultValue={user?.name || ""}
                      placeholder="Nhập họ và tên của bạn"
                    />
                  </label>
                  <label>
                    Số điện thoại *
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
                    Nội dung cần tư vấn
                    <textarea
                      name="message"
                      rows="4"
                      defaultValue={`Tôi muốn nhận báo giá lăn bánh và lịch xem thực tế mẫu xe ${vehicle.name} (${vehicle.variantName}).`}
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn btn-primary full"
                    disabled={consultSubmitting}
                  >
                    {consultSubmitting ? "Đang gửi..." : "Gửi yêu cầu tư vấn"}
                    <ArrowUpRight size={16} />
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
