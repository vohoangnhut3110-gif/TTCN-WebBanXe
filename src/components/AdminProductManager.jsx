import { useState, useEffect } from "react";
import { Pencil, Trash2, Plus, X, RefreshCcw } from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const emptyCar = {
  vehicle_name: "",
  vehicle_type: "car",
  brand_id: "",
  price: "",
  model_year: "",
  engine_capacity_cc: "",
  fuel_type: "",
  transmission: "",
  seat_count: "",
  short_description: "",
  description: "",
  is_test_ride_available: false,
  image_url: "",
};

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=800&q=80";

const resolveImageSrc = (raw) => {
  if (!raw || typeof raw !== "string") return FALLBACK_IMG;
  const val = raw.trim();
  if (!val) return FALLBACK_IMG;
  if (
    val.startsWith("data:") ||
    val.startsWith("http://") ||
    val.startsWith("https://") ||
    val.startsWith("/")
  ) {
    return val;
  }
  if (/^[A-Za-z0-9+/=]{120,}$/.test(val)) {
    return `data:image/jpeg;base64,${val}`;
  }
  return FALLBACK_IMG;
};

const handleImgError = (e) => {
  if (e.currentTarget.dataset.fallbackApplied) return;
  e.currentTarget.dataset.fallbackApplied = "1";
  e.currentTarget.src = FALLBACK_IMG;
};

const emptyPart = {
  part_name: "",
  sku: "",
  category: "",
  description: "",
  price: "",
  stock_quantity: "",
  image_url: "",
};

const isModel3DSource = (src = "") =>
  /\.(glb|gltf)(\?.*)?$/i.test(src) ||
  src.startsWith("data:model/") ||
  src.startsWith("data:application/octet-stream");

function fileToCompressedDataUrl(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh!"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminProductManager({ user, onProductAdded }) {
  const [tab, setTab] = useState("cars"); // "cars" | "parts"
  const [mediaType, setMediaType] = useState("image"); // "image" | "model3d"
  const [cars, setCars] = useState([]);
  const [parts, setParts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [newBrandName, setNewBrandName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [carForm, setCarForm] = useState(emptyCar);
  const [partForm, setPartForm] = useState(emptyPart);

  const isCars = tab === "cars";

  const loadCars = async () => {
    const res = await fetch(`${API}/cars`);
    if (!res.ok) throw new Error("Không tải được danh sách xe");
    return res.json();
  };

  const loadParts = async () => {
    const res = await fetch(`${API}/parts`);
    if (!res.ok) throw new Error("Không tải được danh sách phụ tùng");
    return res.json();
  };

  const loadBrands = async () => {
    const res = await fetch(`${API}/brands`);
    if (!res.ok) throw new Error("Không tải được danh sách hãng xe");
    return res.json();
  };

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [dataCars, dataParts, dataBrands] = await Promise.all([
        loadCars(),
        loadParts(),
        loadBrands(),
      ]);
      setCars(Array.isArray(dataCars) ? dataCars : []);
      setParts(Array.isArray(dataParts) ? dataParts : []);
      setBrands(Array.isArray(dataBrands) ? dataBrands : []);
    } catch (err) {
      setError(err.message || "Lỗi tải dữ liệu sản phẩm!");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2500);
  };

  const handleImageFile = async (e, target) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn đúng định dạng file hình ảnh!");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Dung lượng ảnh tối đa 8MB!");
      return;
    }

    setError("");
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      if (target === "car") {
        setCarForm((prev) => ({ ...prev, image_url: dataUrl }));
      } else {
        setPartForm((prev) => ({ ...prev, image_url: dataUrl }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleModel3DFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setError("Vui lòng chọn file mô hình 3D định dạng .glb hoặc .gltf!");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError("Dung lượng file 3D tối đa 15MB!");
      return;
    }

    setError("");
    const reader = new FileReader();
    reader.onerror = () => setError("Không đọc được file mô hình 3D!");
    reader.onload = () => {
      setCarForm((prev) => ({ ...prev, image_url: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddBrand = async () => {
    const name = newBrandName.trim();
    if (!name) return;
    setError("");

    const existing = brands.find(
      (b) => b.brand_name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      setNewBrandName("");
      setCarForm((f) => ({ ...f, brand_id: String(existing.brand_id) }));
      flash(`Đã chọn hãng xe "${existing.brand_name}"!`);
      return;
    }

    try {
      const res = await fetch(`${API}/brands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand_name: name }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || data.error || "Thêm hãng xe thất bại!");
      setNewBrandName("");
      const freshBrands = await loadBrands();
      setBrands(Array.isArray(freshBrands) ? freshBrands : []);
      setCarForm((f) => ({ ...f, brand_id: String(data.brand_id) }));
      flash("Đã thêm hãng xe!");
    } catch (err) {
      setError(err.message);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setMediaType("image");
    setNewBrandName("");
    setCarForm(emptyCar);
    setPartForm(emptyPart);
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(isCars ? item.vehicle_id : item.part_id);
    setNewBrandName("");
    if (isCars) {
      setMediaType(isModel3DSource(item.image_url || "") ? "model3d" : "image");
      setCarForm({
        vehicle_name: item.vehicle_name || "",
        vehicle_type: item.vehicle_type || "car",
        brand_id: item.brand_id ? String(item.brand_id) : "",
        price: item.price ?? "",
        model_year: item.model_year || "",
        engine_capacity_cc: item.engine_capacity_cc ?? "",
        fuel_type: item.fuel_type || "",
        transmission: item.transmission || "",
        seat_count: item.seat_count ?? "",
        short_description: item.short_description || "",
        description: item.description || "",
        is_test_ride_available: !!item.is_test_ride_available,
        image_url: item.image_url || "",
      });
    } else {
      setPartForm({
        part_name: item.part_name || "",
        sku: item.sku || "",
        category: item.category || "",
        description: item.description || "",
        price: item.price ?? "",
        stock_quantity: item.stock_quantity ?? "",
        image_url: item.image_url || "",
      });
    }
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setMediaType("image");
    setNewBrandName("");
    setCarForm(emptyCar);
    setPartForm(emptyPart);
  };

  const submitCar = async (e) => {
    e.preventDefault();
    setError("");
    try {
      let resolvedBrandId = carForm.brand_id ? Number(carForm.brand_id) : null;
      const pendingBrandName = newBrandName.trim();

      if (pendingBrandName) {
        const existingBrand = brands.find(
          (b) =>
            b.brand_name.trim().toLowerCase() ===
            pendingBrandName.toLowerCase(),
        );
        if (existingBrand) {
          resolvedBrandId = Number(existingBrand.brand_id);
        } else {
          const brandRes = await fetch(`${API}/brands`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ brand_name: pendingBrandName }),
          });
          const brandData = await brandRes.json();
          if (!brandRes.ok) {
            throw new Error(
              brandData.message ||
                brandData.error ||
                "Thêm hãng xe mới thất bại!",
            );
          }
          resolvedBrandId = Number(brandData.brand_id);
        }
        setNewBrandName("");
      }

      const payload = {
        ...carForm,
        brand_id: resolvedBrandId,
        price: Number(carForm.price) || 0,
        model_year: carForm.model_year ? Number(carForm.model_year) : null,
        engine_capacity_cc: carForm.engine_capacity_cc
          ? Number(carForm.engine_capacity_cc)
          : null,
        seat_count: carForm.seat_count ? Number(carForm.seat_count) : null,
        is_test_ride_available: !!carForm.is_test_ride_available,
      };

      const url = editingId ? `${API}/cars/${editingId}` : `${API}/cars`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || data.error || "Lưu xe thất bại!");

      flash(editingId ? "Cập nhật xe thành công!" : "Đã thêm xe mới!");
      closeForm();
      await refresh();
      onProductAdded && onProductAdded();
    } catch (err) {
      setError(err.message);
    }
  };

  const submitPart = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const payload = {
        ...partForm,
        price: Number(partForm.price) || 0,
        stock_quantity: Number(partForm.stock_quantity) || 0,
      };

      const url = editingId ? `${API}/parts/${editingId}` : `${API}/parts`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || data.error || "Lưu phụ tùng thất bại!");

      flash(
        editingId ? "Cập nhật phụ tùng thành công!" : "Đã thêm phụ tùng mới!",
      );
      closeForm();
      await refresh();
      onProductAdded && onProductAdded();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (item) => {
    const id = isCars ? item.vehicle_id : item.part_id;
    const name = isCars ? item.vehicle_name : item.part_name;
    if (!window.confirm(`Xoá "${name}"? Hành động này không thể hoàn tác.`))
      return;

    setError("");
    try {
      const url = isCars ? `${API}/cars/${id}` : `${API}/parts/${id}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || data.error || "Xoá thất bại!");

      flash("Đã xoá sản phẩm!");
      await refresh();
      onProductAdded && onProductAdded();
    } catch (err) {
      setError(err.message);
    }
  };

  if (user && user.role !== "admin") {
    return (
      <p className="empty-state" style={{ padding: "80px 8%" }}>
        Chỉ tài khoản admin mới có quyền quản lý sản phẩm.
      </p>
    );
  }

  const list = isCars ? cars : parts;
  const fieldStyle = { width: "100%", minWidth: 0, boxSizing: "border-box" };

  return (
    <div className="admin-product-manager" style={{ padding: "40px 6%" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Quản lý sản phẩm</h2>
          <p style={{ margin: "4px 0 0", opacity: 0.7 }}>
            Thêm, sửa, xoá xe và phụ tùng trong hệ thống.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-ghost" onClick={refresh} type="button">
            <RefreshCcw size={16} /> Làm mới
          </button>
          <button className="btn btn-dark" onClick={openAddForm} type="button">
            <Plus size={16} /> Thêm {isCars ? "xe" : "phụ tùng"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          type="button"
          className={isCars ? "filter active" : "filter"}
          onClick={() => {
            setTab("cars");
            closeForm();
          }}
        >
          Xe ({cars.length})
        </button>
        <button
          type="button"
          className={!isCars ? "filter active" : "filter"}
          onClick={() => {
            setTab("parts");
            closeForm();
          }}
        >
          Phụ tùng ({parts.length})
        </button>
      </div>

      {notice && (
        <div
          style={{
            padding: "10px 14px",
            background: "#1f9d55",
            color: "#fff",
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          style={{
            padding: "10px 14px",
            background: "#c0392b",
            color: "#fff",
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={isCars ? submitCar : submitPart}
          style={{
            border: "1px solid rgba(0,0,0,0.12)",
            borderRadius: 12,
            padding: 20,
            marginBottom: 24,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          <div
            style={{
              gridColumn: "1 / -1",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <strong>
              {editingId ? "Sửa" : "Thêm"} {isCars ? "xe" : "phụ tùng"}
            </strong>
            <button
              type="button"
              onClick={closeForm}
              className="btn btn-ghost"
              style={{ padding: 6 }}
            >
              <X size={16} />
            </button>
          </div>

          {isCars ? (
            <>
              <label style={{ minWidth: 0 }}>
                Tên xe *
                <input
                  required
                  style={fieldStyle}
                  value={carForm.vehicle_name}
                  onChange={(e) =>
                    setCarForm({ ...carForm, vehicle_name: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Loại xe *
                <select
                  style={fieldStyle}
                  value={carForm.vehicle_type}
                  onChange={(e) =>
                    setCarForm({ ...carForm, vehicle_type: e.target.value })
                  }
                >
                  <option value="car">Ô tô</option>
                  <option value="motorcycle">Xe máy</option>
                </select>
              </label>
              <label style={{ minWidth: 0 }}>
                Hãng xe
                <select
                  style={fieldStyle}
                  value={carForm.brand_id}
                  onChange={(e) =>
                    setCarForm({ ...carForm, brand_id: e.target.value })
                  }
                >
                  <option value="">
                    -- Để trống (tự xếp "Chưa phân loại") --
                  </option>
                  {brands.map((b) => (
                    <option key={b.brand_id} value={b.brand_id}>
                      {b.brand_name}
                    </option>
                  ))}
                </select>
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 8,
                  minWidth: 0,
                }}
              >
                <label style={{ flex: 1, minWidth: 0 }}>
                  Thêm hãng mới
                  <input
                    style={fieldStyle}
                    value={newBrandName}
                    onChange={(e) => setNewBrandName(e.target.value)}
                    placeholder="VD: Honda, Porsche..."
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                  onClick={handleAddBrand}
                >
                  <Plus size={15} /> Thêm
                </button>
              </div>
              <label style={{ minWidth: 0 }}>
                Giá (VNĐ) *
                <input
                  required
                  type="number"
                  min="0"
                  style={fieldStyle}
                  value={carForm.price}
                  onChange={(e) =>
                    setCarForm({ ...carForm, price: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Năm sản xuất
                <input
                  type="number"
                  style={fieldStyle}
                  value={carForm.model_year}
                  onChange={(e) =>
                    setCarForm({ ...carForm, model_year: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Dung tích động cơ (cc)
                <input
                  type="number"
                  style={fieldStyle}
                  value={carForm.engine_capacity_cc}
                  onChange={(e) =>
                    setCarForm({
                      ...carForm,
                      engine_capacity_cc: e.target.value,
                    })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Nhiên liệu
                <input
                  style={fieldStyle}
                  value={carForm.fuel_type}
                  onChange={(e) =>
                    setCarForm({ ...carForm, fuel_type: e.target.value })
                  }
                  placeholder="Xăng / Điện / Hybrid..."
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Hộp số
                <input
                  style={fieldStyle}
                  value={carForm.transmission}
                  onChange={(e) =>
                    setCarForm({ ...carForm, transmission: e.target.value })
                  }
                  placeholder="Số tự động / Số sàn..."
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Số chỗ ngồi
                <input
                  type="number"
                  style={fieldStyle}
                  value={carForm.seat_count}
                  onChange={(e) =>
                    setCarForm({ ...carForm, seat_count: e.target.value })
                  }
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={carForm.is_test_ride_available}
                  onChange={(e) =>
                    setCarForm({
                      ...carForm,
                      is_test_ride_available: e.target.checked,
                    })
                  }
                />
                Cho phép lái thử
              </label>
              <label style={{ gridColumn: "1 / -1" }}>
                Mô tả ngắn
                <input
                  style={fieldStyle}
                  value={carForm.short_description}
                  onChange={(e) =>
                    setCarForm({
                      ...carForm,
                      short_description: e.target.value,
                    })
                  }
                />
              </label>
              <label style={{ gridColumn: "1 / -1" }}>
                Mô tả chi tiết
                <textarea
                  rows={2}
                  style={fieldStyle}
                  value={carForm.description}
                  onChange={(e) =>
                    setCarForm({ ...carForm, description: e.target.value })
                  }
                />
              </label>

              <div
                style={{
                  gridColumn: "1 / -1",
                  padding: 14,
                  borderRadius: 10,
                  background: "rgba(0,0,0,0.03)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: 20,
                    marginBottom: 12,
                    fontWeight: 600,
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="mediaType"
                      checked={mediaType === "image"}
                      onChange={() => {
                        setMediaType("image");
                        setCarForm({ ...carForm, image_url: "" });
                      }}
                    />
                    1. Dùng Hình ảnh
                  </label>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="mediaType"
                      checked={mediaType === "model3d"}
                      onChange={() => {
                        setMediaType("model3d");
                        setCarForm({ ...carForm, image_url: "" });
                      }}
                    />
                    2. Dùng Model 3D (.glb / .gltf)
                  </label>
                </div>

                {mediaType === "image" ? (
                  <>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageFile(e, "car")}
                    />
                    {carForm.image_url && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          marginTop: 10,
                        }}
                      >
                        <img
                          src={resolveImageSrc(carForm.image_url)}
                          onError={handleImgError}
                          alt="Xem trước xe"
                          style={{
                            width: 140,
                            height: 90,
                            objectFit: "cover",
                            borderRadius: 8,
                            border: "1px solid rgba(0,0,0,0.12)",
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() =>
                            setCarForm({ ...carForm, image_url: "" })
                          }
                        >
                          Xoá ảnh
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <input
                      type="file"
                      accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                      onChange={handleModel3DFile}
                    />
                    {carForm.image_url && (
                      <div style={{ marginTop: 10 }}>
                        <model-viewer
                          src={carForm.image_url}
                          camera-controls
                          auto-rotate
                          shadow-intensity="1"
                          style={{
                            width: "100%",
                            height: 240,
                            background: "#f4f4f5",
                            borderRadius: 8,
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ marginTop: 8 }}
                          onClick={() =>
                            setCarForm({ ...carForm, image_url: "" })
                          }
                        >
                          Xoá model 3D
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <label style={{ minWidth: 0 }}>
                Tên phụ tùng *
                <input
                  required
                  style={fieldStyle}
                  value={partForm.part_name}
                  onChange={(e) =>
                    setPartForm({ ...partForm, part_name: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                SKU *
                <input
                  required
                  disabled={!!editingId}
                  style={fieldStyle}
                  value={partForm.sku}
                  onChange={(e) =>
                    setPartForm({ ...partForm, sku: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Phân loại
                <input
                  style={fieldStyle}
                  value={partForm.category}
                  onChange={(e) =>
                    setPartForm({ ...partForm, category: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Giá (VNĐ) *
                <input
                  required
                  type="number"
                  min="0"
                  style={fieldStyle}
                  value={partForm.price}
                  onChange={(e) =>
                    setPartForm({ ...partForm, price: e.target.value })
                  }
                />
              </label>
              <label style={{ minWidth: 0 }}>
                Tồn kho
                <input
                  type="number"
                  min="0"
                  style={fieldStyle}
                  value={partForm.stock_quantity}
                  onChange={(e) =>
                    setPartForm({ ...partForm, stock_quantity: e.target.value })
                  }
                />
              </label>
              <label style={{ gridColumn: "1 / -1" }}>
                Mô tả
                <textarea
                  rows={2}
                  style={fieldStyle}
                  value={partForm.description}
                  onChange={(e) =>
                    setPartForm({ ...partForm, description: e.target.value })
                  }
                />
              </label>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block" }}>
                  Hình ảnh phụ tùng (Chọn file từ máy)
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFile(e, "part")}
                  />
                </label>
                {partForm.image_url && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      marginTop: 10,
                    }}
                  >
                    <img
                      src={resolveImageSrc(partForm.image_url)}
                      onError={handleImgError}
                      alt="Xem trước phụ tùng"
                      style={{
                        width: 140,
                        height: 90,
                        objectFit: "cover",
                        borderRadius: 8,
                        border: "1px solid rgba(0,0,0,0.12)",
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() =>
                        setPartForm({ ...partForm, image_url: "" })
                      }
                    >
                      Xoá ảnh
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10 }}>
            <button type="submit" className="btn btn-dark">
              {editingId ? "Lưu thay đổi" : "Thêm mới"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={closeForm}>
              Huỷ
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p>Đang tải dữ liệu...</p>
      ) : list.length === 0 ? (
        <p className="empty-state">Chưa có {isCars ? "xe" : "phụ tùng"} nào.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr
                style={{
                  textAlign: "left",
                  borderBottom: "1px solid rgba(0,0,0,0.12)",
                }}
              >
                <th style={{ padding: "8px 10px" }}>Hiển thị</th>
                <th style={{ padding: "8px 10px" }}>Tên</th>
                {isCars ? (
                  <th style={{ padding: "8px 10px" }}>Loại xe</th>
                ) : (
                  <th style={{ padding: "8px 10px" }}>SKU</th>
                )}
                <th style={{ padding: "8px 10px" }}>Giá</th>
                {!isCars && <th style={{ padding: "8px 10px" }}>Tồn kho</th>}
                <th style={{ padding: "8px 10px" }}>Trạng thái</th>
                <th style={{ padding: "8px 10px" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => {
                const id = isCars ? item.vehicle_id : item.part_id;
                const is3D = isModel3DSource(item.image_url || "");
                return (
                  <tr
                    key={id}
                    style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}
                  >
                    <td style={{ padding: "8px 10px" }}>
                      {!item.image_url ? (
                        <span style={{ opacity: 0.4, fontSize: 12 }}>
                          Chưa có
                        </span>
                      ) : is3D ? (
                        <span
                          style={{
                            padding: "4px 8px",
                            borderRadius: 6,
                            background: "#111827",
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          3D MODEL
                        </span>
                      ) : (
                        <img
                          src={resolveImageSrc(item.image_url)}
                          onError={handleImgError}
                          alt={isCars ? item.vehicle_name : item.part_name}
                          style={{
                            width: 56,
                            height: 38,
                            objectFit: "cover",
                            borderRadius: 6,
                          }}
                        />
                      )}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {isCars ? item.vehicle_name : item.part_name}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {isCars
                        ? item.vehicle_type === "motorcycle"
                          ? "Xe máy"
                          : "Ô tô"
                        : item.sku}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {Number(item.price || 0).toLocaleString("vi-VN")}₫
                    </td>
                    {!isCars && (
                      <td style={{ padding: "8px 10px" }}>
                        {item.stock_quantity}
                      </td>
                    )}
                    <td style={{ padding: "8px 10px" }}>
                      {item.is_active ? "Đang bán" : "Đã ẩn"}
                    </td>
                    <td
                      style={{ padding: "8px 10px", display: "flex", gap: 8 }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => openEditForm(item)}
                        title="Sửa"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => handleDelete(item)}
                        title="Xoá"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
