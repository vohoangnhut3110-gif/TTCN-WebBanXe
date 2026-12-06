export const VEHICLE_STATUS_MAP = {
  new: { key: "new", label: "Xe mới" },
  in_stock: { key: "new", label: "Xe mới" },
  used: { key: "used", label: "Xe cũ" },
  coming_soon: { key: "coming_soon", label: "Sắp về hàng" },
  reserved: { key: "coming_soon", label: "Sắp về hàng" },
  sold: { key: "sold", label: "Đã bán" },
};

export function toSlug(text, id) {
  const clean = String(text || "san-pham")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return id ? `${clean}-${id}` : clean;
}

export function extractVehicleId(slugOrId) {
  if (!slugOrId) return null;
  if (/^\d+$/.test(String(slugOrId))) return Number(slugOrId);
  const match = String(slugOrId).match(/-(\d+)$/);
  return match ? Number(match[1]) : null;
}

export function formatVND(amount) {
  const num = Number(amount || 0);
  if (!num) return "Liên hệ";
  return num.toLocaleString("vi-VN") + "₫";
}

function parseSpecifications(rawSpecs) {
  if (!rawSpecs) return {};
  if (typeof rawSpecs === "object") return rawSpecs;
  try {
    return JSON.parse(rawSpecs);
  } catch {
    return {};
  }
}

export function mapVehicleFromApi(c) {
  const specs = parseSpecifications(c.specifications);
  const isMoto = c.vehicle_type === "motorcycle";

  // Giá niêm yết, giá bán hiện tại & giá khuyến mãi từ dữ liệu API
  const retailPrice = Number(c.retail_price ?? c.price ?? 0);
  const salePrice = Number(c.sale_price ?? specs.sale_price ?? 0);
  const hasPromo = salePrice > 0 && retailPrice > 0 && salePrice < retailPrice;
  const currentPrice = hasPromo ? salePrice : retailPrice;
  const depositAmount = Number(c.deposit_amount ?? specs.deposit_amount ?? 0);

  // Trạng thái xe: Xe mới, Xe cũ, Sắp về hàng, Đã bán
  const rawStatus = c.vehicle_status || c.condition || c.unit_status || "new";
  const statusInfo = VEHICLE_STATUS_MAP[rawStatus] || VEHICLE_STATUS_MAP.new;

  const engineCapacity = c.engine_capacity_cc
    ? `${Number(c.engine_capacity_cc)}cc`
    : specs.engine || "Đang cập nhật";

  const horsepower =
    c.horsepower || specs.horsepower || specs.power || "Đang cập nhật";
  const torque = c.torque || specs.torque || "Đang cập nhật";
  const rpm = c.rpm || specs.rpm || "Đang cập nhật";
  const cylinders =
    c.cylinders || specs.cylinders || (isMoto ? "1 Xi-lanh" : "4 Xi-lanh");
  const topSpeed = c.top_speed || specs.top_speed || "Đang cập nhật";
  const acceleration = c.acceleration || specs.acceleration || "Đang cập nhật";
  const fuelConsumption =
    c.fuel_consumption || specs.fuel_consumption || "Đang cập nhật";

  // Hệ thống phanh
  const frontBrake = c.front_brake || specs.front_brake || "Đang cập nhật";
  const rearBrake = c.rear_brake || specs.rear_brake || "Đang cập nhật";
  const brakeTech = c.brake_tech || specs.brake_tech || "ABS / EBD";

  // Thông số chuyên biệt Ô tô vs Xe máy
  const transmission = c.transmission || specs.transmission || "Tự động";
  const drivetrain = c.drivetrain || specs.drivetrain || "Đang cập nhật";
  const seatCount = c.seat_count ? `${c.seat_count} chỗ` : "Đang cập nhật";
  const engineType =
    c.engine_type || specs.engine_type || c.fuel_type || "Đang cập nhật";
  const fuelTankCapacity =
    c.fuel_tank_capacity || specs.fuel_tank_capacity || "Đang cập nhật";

  const slug = c.slug || toSlug(c.vehicle_name, c.vehicle_id);

  // Nhóm thông số phù hợp riêng cho từng loại xe (Yêu cầu mục 4)
  const categorySpecificSpecs = isMoto
    ? [
        { label: "Dung tích xi-lanh", value: engineCapacity },
        { label: "Công suất", value: horsepower },
        { label: "Mô-men xoắn", value: torque },
        { label: "Loại động cơ", value: engineType },
        {
          label: "Hệ thống phanh",
          value:
            frontBrake !== "Đang cập nhật"
              ? `${frontBrake} / ${brakeTech}`
              : brakeTech,
        },
        { label: "Dung tích bình xăng", value: fuelTankCapacity },
      ]
    : [
        { label: "Công suất", value: horsepower },
        { label: "Dung tích động cơ", value: engineCapacity },
        { label: "Hộp số", value: transmission },
        { label: "Hệ dẫn động", value: drivetrain },
        { label: "Số chỗ ngồi", value: seatCount },
        { label: "Mô-men xoắn", value: torque },
      ];

  return {
    id: `car-${c.vehicle_id}`,
    rawId: c.vehicle_id,
    slug,
    variantId: c.variant_id,
    sku: c.sku || "",
    kind: "car",
    itemType: "vehicle",
    vehicleCategory: isMoto ? "motorcycle" : "car",
    type: isMoto ? "Xe máy" : "Ô tô",

    // Thông tin tổng quan
    name: c.vehicle_name,
    variantName: c.variant_name || c.sku || "Tiêu chuẩn",
    brand: c.brand_name || "Neural Auto",
    year: c.model_year || "2026",
    statusKey: statusInfo.key,
    statusLabel: statusInfo.label,
    tag: statusInfo.label,

    // Giá bán
    retailPrice,
    salePrice: hasPromo ? salePrice : null,
    currentPrice,
    depositAmount,
    hasPromo,
    price: formatVND(currentPrice),
    retailPriceFormatted: formatVND(retailPrice),
    salePriceFormatted: hasPromo ? formatVND(salePrice) : null,
    depositFormatted: depositAmount > 0 ? formatVND(depositAmount) : null,

    // Thông số 4 cột nổi bật & vận hành
    horsepower,
    engine: engineCapacity,
    rpm,
    cylinders,
    torque,
    topSpeed,
    acceleration,
    fuelConsumption,

    // Phanh
    frontBrake,
    rearBrake,
    brakeTech,

    // Chuyên biệt Ô tô / Xe máy
    transmission,
    drivetrain,
    seats: seatCount,
    fuel: c.fuel_type || "Đang cập nhật",
    engineType,
    fuelTankCapacity,
    categorySpecificSpecs,

    // Hiển thị tóm tắt
    spec:
      [
        c.engine_capacity_cc ? `${c.engine_capacity_cc} cc` : null,
        c.transmission,
        c.fuel_type,
      ]
        .filter(Boolean)
        .join(" • ") || "Tiêu chuẩn",
    power: horsepower !== "Đang cập nhật" ? horsepower : seatCount,
    testRide: Boolean(c.is_test_ride_available),
    shortDescription: c.short_description || "",
    description: c.description || "",
    image:
      c.image_url ||
      "https://images.unsplash.com/photo-1614200187524-dc4b892acabf?auto=format&fit=crop&w=1200&q=85",
  };
}
