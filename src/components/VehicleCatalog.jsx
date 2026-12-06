import { useMemo } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { ChevronDown, Search, RotateCcw, Heart } from "lucide-react";
import VehicleCard from "./VehicleCard.jsx";

export default function VehicleCatalog({
  cars = [],
  favorites = [],
  onToggleFavorite,
  title = "Our Vehicles",
  subtitle = "Sản phẩm xe tuyển chọn — Ô tô & Xe máy",
  showSearch = true,
  limit = null,
  onViewAll,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const routerNavigate = useNavigate();
  const location = useLocation();

  const vehicleType = searchParams.get("type") || "all";
  const brand = searchParams.get("brand") || "all";
  const condition = searchParams.get("status") || "all";
  const priceRange = searchParams.get("price") || "all";
  const sortBy = searchParams.get("sort") || "relevant";
  const query = searchParams.get("q") || "";
  const onlyFavorites = searchParams.get("fav") === "1";

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "all" || (key === "sort" && value === "relevant")) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchParams({}, { replace: true });
  };

  // Lấy danh sách thương hiệu từ dữ liệu thực tế
  const brandOptions = useMemo(() => {
    const unique = new Set(cars.map((c) => c.brand).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [cars]);

  const filteredCars = useMemo(() => {
    let result = [...cars];

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.brand.toLowerCase().includes(q) ||
          c.variantName.toLowerCase().includes(q),
      );
    }

    if (vehicleType !== "all") {
      result = result.filter((c) => c.vehicleCategory === vehicleType);
    }

    if (brand !== "all") {
      result = result.filter((c) => c.brand === brand);
    }

    if (condition !== "all") {
      result = result.filter((c) => c.statusKey === condition);
    }

    if (priceRange !== "all") {
      result = result.filter((c) => {
        const p = c.currentPrice;
        if (priceRange === "under-100m") return p > 0 && p < 100_000_000;
        if (priceRange === "100m-500m")
          return p >= 100_000_000 && p <= 500_000_000;
        if (priceRange === "500m-2b")
          return p > 500_000_000 && p <= 2_000_000_000;
        if (priceRange === "over-2b") return p > 2_000_000_000;
        return true;
      });
    }

    if (onlyFavorites) {
      result = result.filter((c) => favorites.includes(c.id));
    }

    if (sortBy === "price-asc") {
      result.sort((a, b) => a.currentPrice - b.currentPrice);
    } else if (sortBy === "price-desc") {
      result.sort((a, b) => b.currentPrice - a.currentPrice);
    } else if (sortBy === "newest") {
      result.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    }

    return typeof limit === "number" ? result.slice(0, limit) : result;
  }, [
    cars,
    query,
    vehicleType,
    brand,
    condition,
    priceRange,
    sortBy,
    onlyFavorites,
    favorites,
    limit,
  ]);

  const hasActiveFilter =
    vehicleType !== "all" ||
    brand !== "all" ||
    condition !== "all" ||
    priceRange !== "all" ||
    sortBy !== "relevant" ||
    query.trim() !== "" ||
    onlyFavorites;

  const handleOpenDetail = (car) => {
    routerNavigate(`/san-pham/${car.slug}`, {
      state: { fromSearch: location.search },
    });
  };

  return (
    <section className="vc-section">
      <div className="vc-container">
        {/* Tiêu đề lớn giống Hình 1 */}
        <div className="vc-header-row">
          <div>
            <p className="vc-eyebrow">{subtitle}</p>
            <h1 className="vc-main-title">{title}</h1>
          </div>

          {onViewAll && (
            <button
              type="button"
              className="vc-view-all-btn"
              onClick={onViewAll}
            >
              Xem tất cả sản phẩm
            </button>
          )}
        </div>

        {/* Thanh bộ lọc viên thuốc (Pill Filters) giống Hình 1 */}
        <div className="vc-toolbar">
          <div className="vc-filter-pills">
            {/* Bộ lọc loại xe */}
            <div className="vc-select-pill">
              <select
                aria-label="Loại xe"
                value={vehicleType}
                onChange={(e) => updateFilter("type", e.target.value)}
              >
                <option value="all">Loại xe: Tất cả</option>
                <option value="car">Ô tô</option>
                <option value="motorcycle">Xe máy</option>
              </select>
              <ChevronDown size={15} />
            </div>

            {/* Bộ lọc thương hiệu */}
            <div className="vc-select-pill">
              <select
                aria-label="Thương hiệu"
                value={brand}
                onChange={(e) => updateFilter("brand", e.target.value)}
              >
                <option value="all">Thương hiệu: Tất cả</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>

            {/* Bộ lọc tình trạng */}
            <div className="vc-select-pill">
              <select
                aria-label="Tình trạng"
                value={condition}
                onChange={(e) => updateFilter("status", e.target.value)}
              >
                <option value="all">Tình trạng: Tất cả</option>
                <option value="new">Xe mới</option>
                <option value="used">Xe cũ</option>
                <option value="coming_soon">Sắp về hàng</option>
                <option value="sold">Đã bán</option>
              </select>
              <ChevronDown size={15} />
            </div>

            {/* Bộ lọc giá bán */}
            <div className="vc-select-pill">
              <select
                aria-label="Giá bán"
                value={priceRange}
                onChange={(e) => updateFilter("price", e.target.value)}
              >
                <option value="all">Giá bán: Tất cả</option>
                <option value="under-100m">Dưới 100 triệu</option>
                <option value="100m-500m">100 – 500 triệu</option>
                <option value="500m-2b">500 triệu – 2 tỷ</option>
                <option value="over-2b">Trên 2 tỷ</option>
              </select>
              <ChevronDown size={15} />
            </div>

            {/* Sắp xếp */}
            <div className="vc-select-pill">
              <select
                aria-label="Sắp xếp"
                value={sortBy}
                onChange={(e) => updateFilter("sort", e.target.value)}
              >
                <option value="relevant">Mức độ liên quan</option>
                <option value="price-asc">Giá: Thấp đến Cao</option>
                <option value="price-desc">Giá: Cao đến Thấp</option>
                <option value="newest">Năm sản xuất mới nhất</option>
              </select>
              <ChevronDown size={15} />
            </div>

            {/* Lọc nhanh yêu thích */}
            <button
              type="button"
              className={`vc-chip-toggle ${onlyFavorites ? "is-active" : ""}`}
              onClick={() => updateFilter("fav", onlyFavorites ? "" : "1")}
            >
              <Heart
                size={14}
                fill={onlyFavorites ? "#D40000" : "none"}
                color={onlyFavorites ? "#D40000" : "currentColor"}
              />
              Yêu thích ({favorites.length})
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                className="vc-reset-btn"
                onClick={resetAllFilters}
              >
                <RotateCcw size={14} /> Đặt lại
              </button>
            )}
          </div>

          {showSearch && (
            <div className="vc-search-pill">
              <Search size={16} />
              <input
                type="text"
                value={query}
                onChange={(e) => updateFilter("q", e.target.value)}
                placeholder="Tìm tên xe, hãng xe..."
              />
            </div>
          )}
        </div>

        {/* Lưới thẻ sản phẩm: Desktop 3 cột, Tablet 2 cột, Mobile 1 cột */}
        {filteredCars.length > 0 ? (
          <div className="vc-grid">
            {filteredCars.map((car) => (
              <VehicleCard
                key={car.id}
                car={car}
                isFavorite={favorites.includes(car.id)}
                onToggleFavorite={onToggleFavorite}
                onSelect={handleOpenDetail}
              />
            ))}
          </div>
        ) : (
          <div className="vc-empty">
            <h3>Không tìm thấy mẫu xe phù hợp</h3>
            <p>Thử điều chỉnh điều kiện lọc hoặc đặt lại bộ lọc mặc định.</p>
            <button
              type="button"
              className="vc-reset-btn"
              onClick={resetAllFilters}
            >
              Hiển thị tất cả xe
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
