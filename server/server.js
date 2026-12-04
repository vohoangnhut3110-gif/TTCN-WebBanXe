const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ limit: "25mb", extended: true }));

// Kết nối MariaDB / MySQL
const db = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "showroom_db",
});

// Helper: query promise
const q = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.query(sql, params, (err, results) => {
      if (err) reject(err);
      else resolve(results);
    });
  });

// Tự động kiểm tra, bổ sung cột và đồng bộ tiền cọc từ bảng payments vào orders
const ensureOrderPaymentSchema = async () => {
  try {
    const cols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders'`,
    );
    const existing = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));

    const alterParts = [];
    if (!existing.has("total_amount")) {
      alterParts.push("ADD COLUMN total_amount DECIMAL(15, 2) NOT NULL DEFAULT 0");
    }
    if (!existing.has("paid_amount")) {
      alterParts.push("ADD COLUMN paid_amount DECIMAL(15, 2) NOT NULL DEFAULT 0");
    }
    if (!existing.has("remaining_amount")) {
      alterParts.push("ADD COLUMN remaining_amount DECIMAL(15, 2) NOT NULL DEFAULT 0");
    }
    if (!existing.has("payment_status")) {
      alterParts.push(
        "ADD COLUMN payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid'",
      );
    }
    if (!existing.has("note")) {
      alterParts.push("ADD COLUMN note TEXT NULL");
    }

    if (alterParts.length > 0) {
      await q(`ALTER TABLE orders ${alterParts.join(", ")}`);
      console.log("Đã cập nhật cấu trúc cột đặt cọc/thanh toán cho bảng orders!");
    }

    // Nếu DB cũ có cột deposit_amount thì gộp sang paid_amount
    if (existing.has("deposit_amount")) {
      await q(`
        UPDATE orders
        SET paid_amount = GREATEST(COALESCE(paid_amount, 0), COALESCE(deposit_amount, 0))
      `);
    }

    // Đồng bộ toàn bộ giao dịch thành công từ bảng payments sang orders.paid_amount
    const payCols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments'`,
    );
    const payColSet = new Set(payCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    const amountCol = payColSet.has("amount")
      ? "amount"
      : payColSet.has("payment_amount")
        ? "payment_amount"
        : null;

    if (amountCol) {
      await q(`
        UPDATE orders o
        LEFT JOIN (
          SELECT order_id, COALESCE(SUM(${amountCol}), 0) AS total_paid
          FROM payments
          WHERE payment_status = 'success'
          GROUP BY order_id
        ) p ON o.order_id = p.order_id
        SET o.paid_amount = GREATEST(COALESCE(o.paid_amount, 0), COALESCE(p.total_paid, 0))
      `);
    }

    // Cập nhật lại remaining_amount và payment_status
    await q(`
      UPDATE orders
      SET remaining_amount = GREATEST(0, COALESCE(total_amount, 0) - COALESCE(paid_amount, 0)),
          payment_status = CASE
            WHEN COALESCE(total_amount, 0) > 0 AND COALESCE(paid_amount, 0) >= COALESCE(total_amount, 0) THEN 'paid'
            WHEN COALESCE(paid_amount, 0) > 0 OR order_status = 'deposit_paid' THEN 'deposited'
            ELSE 'unpaid'
          END
    `);
  } catch (err) {
    console.error("Lưu ý khi đồng bộ schema bảng orders:", err.message);
  }
};

// Tự động kiểm tra cột tồn kho cho xe & chi tiết sản phẩm trong đơn hàng
const ensureInventorySchema = async () => {
  try {
    // 1. Đảm bảo vehicle_variants có cột stock_quantity
    const vvCols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicle_variants'`,
    );
    const vvSet = new Set(vvCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!vvSet.has("stock_quantity")) {
      await q(
        "ALTER TABLE vehicle_variants ADD COLUMN stock_quantity INT NOT NULL DEFAULT 10",
      );
      console.log("Đã thêm cột stock_quantity cho bảng vehicle_variants!");
    }

    // 2. Đảm bảo orders có cột items_json (lưu danh sách item để hoàn kho khi hủy đơn)
    const ordCols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders'`,
    );
    const ordSet = new Set(ordCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!ordSet.has("items_json")) {
      await q("ALTER TABLE orders ADD COLUMN items_json LONGTEXT NULL");
    }
  } catch (err) {
    console.warn("Lưu ý khi đồng bộ schema tồn kho:", err.message);
  }
};

// Đảm bảo bảng `users` có cột plain_password (để admin xem lại mật khẩu khách/nhân viên)
const ensureUsersSchema = async () => {
  try {
    const cols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
    );
    const existing = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!existing.has("plain_password")) {
      await q("ALTER TABLE users ADD COLUMN plain_password VARCHAR(255) NULL");
      console.log("Đã thêm cột plain_password cho bảng users!");
    }
  } catch (err) {
    console.warn("Lưu ý khi đồng bộ schema bảng users:", err.message);
  }
};

// Đảm bảo bảng `payments` tồn tại (một số bản DB cũ/được import thiếu bảng này
// khiến "Lịch sử thanh toán" luôn trống dù đơn hàng đã có)
const ensurePaymentsTable = async () => {
  try {
    const cols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments'`,
    );
    if (!cols.length) {
      await q(`
        CREATE TABLE payments (
          payment_id INT AUTO_INCREMENT PRIMARY KEY,
          order_id INT NOT NULL,
          payment_code VARCHAR(50) NULL,
          amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
          payment_method VARCHAR(30) NULL,
          payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
          paid_at DATETIME NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_payments_order
            FOREIGN KEY (order_id) REFERENCES orders(order_id)
            ON DELETE CASCADE
        )
      `);
      console.log("Đã tự tạo bảng `payments` (chưa có sẵn trong database)!");
    }
  } catch (err) {
    console.warn("Lưu ý khi tạo bảng payments:", err.message);
  }
};

db.connect(async (err) => {
  if (err) {
    console.error("Lỗi kết nối Database:", err.message);
    return;
  }
  console.log("Đã kết nối thành công với MariaDB/MySQL!");
  await ensureUsersSchema();
  await ensurePaymentsTable();
  await ensureOrderPaymentSchema();
  await ensureInventorySchema();
});

// =========================================================
// HEALTH
// =========================================================
app.get("/", (req, res) => {
  res.json({ message: "Neural Auto API đang hoạt động!", version: "1.3" });
});

// =========================================================
// AUTH
// =========================================================

// Đăng ký khách hàng
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password || !phone) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập đầy đủ thông tin (bao gồm SĐT)!" });
    }

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phone)) {
      return res
        .status(400)
        .json({ message: "Số điện thoại không hợp lệ (phải đúng 10 chữ số)!" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự!" });
    }

    const existing = await q("SELECT user_id FROM users WHERE email = ?", [
      email.trim().toLowerCase(),
    ]);
    if (existing.length > 0) {
      return res.status(409).json({ message: "Email đã được đăng ký!" });
    }

    const roles = await q(
      "SELECT role_id FROM roles WHERE role_code = 'customer' LIMIT 1",
    );
    if (!roles.length) {
      return res
        .status(500)
        .json({ message: "Chưa cấu hình role customer trong DB!" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await q(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, plain_password)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        roles[0].role_id,
        name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        passwordHash,
        password,
      ],
    );

    return res.status(201).json({
      message: "Đăng ký thành công!",
      user: {
        user_id: result.insertId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        role: "customer",
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Lỗi máy chủ khi đăng ký!" });
  }
});

// Đăng nhập (khách + nhân viên) bằng Email hoặc Số điện thoại
app.post("/api/auth/login", async (req, res) => {
  try {
    const { identifier, email, password } = req.body;
    const loginInput = (identifier || email || "").trim();

    if (!loginInput || !password) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập email/SĐT và mật khẩu!" });
    }

    const rows = await q(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.password_hash, u.is_active,
              r.role_code, r.role_name
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE u.email = ? OR u.phone = ?
       LIMIT 1`,
      [loginInput.toLowerCase(), loginInput],
    );

    if (!rows.length) {
      return res
        .status(401)
        .json({ message: "Tài khoản hoặc mật khẩu không đúng!" });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: "Tài khoản đã bị khóa!" });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res
        .status(401)
        .json({ message: "Tài khoản hoặc mật khẩu không đúng!" });
    }

    let role = user.role_code;
    if (role === "sale") role = "sales";

    return res.json({
      message: "Đăng nhập thành công!",
      user: {
        user_id: user.user_id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role,
        role_name: user.role_name,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Lỗi máy chủ khi đăng nhập!" });
  }
});

// =========================================================
// VEHICLES / CARS
// =========================================================
const VEHICLE_SELECT = `
  SELECT v.vehicle_id, v.brand_id, v.vehicle_type, v.vehicle_name, v.slug,
         v.model_year, v.short_description, v.description, v.engine_capacity_cc,
         v.fuel_type, v.transmission, v.seat_count, v.is_test_ride_available,
         v.is_active, v.created_at, v.updated_at,
         b.brand_name,
         (SELECT vv.variant_id FROM vehicle_variants vv
            WHERE vv.vehicle_id = v.vehicle_id AND vv.is_active = 1
            ORDER BY vv.variant_id ASC LIMIT 1) AS variant_id,
         (SELECT vv.sku FROM vehicle_variants vv
            WHERE vv.vehicle_id = v.vehicle_id AND vv.is_active = 1
            ORDER BY vv.variant_id ASC LIMIT 1) AS sku,
         (SELECT vv.retail_price FROM vehicle_variants vv
            WHERE vv.vehicle_id = v.vehicle_id AND vv.is_active = 1
            ORDER BY vv.variant_id ASC LIMIT 1) AS price,
         (SELECT vv.stock_quantity FROM vehicle_variants vv
            WHERE vv.vehicle_id = v.vehicle_id AND vv.is_active = 1
            ORDER BY vv.variant_id ASC LIMIT 1) AS stock_quantity,
         (SELECT vi.image_url FROM vehicle_images vi
            WHERE vi.vehicle_id = v.vehicle_id
            ORDER BY vi.is_primary DESC, vi.sort_order ASC LIMIT 1) AS image_url
  FROM vehicles v
  LEFT JOIN brands b ON v.brand_id = b.brand_id`;

const slugify = (str = "") =>
  str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-+|-+$)/g, "");

app.get("/api/cars", async (req, res) => {
  try {
    const results = await q(
      `${VEHICLE_SELECT} WHERE v.is_active = 1 ORDER BY v.vehicle_id DESC`,
    );
    res.json(results);
  } catch (err) {
    console.error("Lỗi lấy danh sách xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.get("/api/vehicles/:id", async (req, res) => {
  try {
    const rows = await q(`${VEHICLE_SELECT} WHERE v.vehicle_id = ?`, [
      req.params.id,
    ]);
    if (!rows.length)
      return res.status(404).json({ message: "Không tìm thấy xe" });
    res.json(rows[0]);
  } catch (err) {
    console.error("Lỗi lấy chi tiết xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.get("/api/brands", async (req, res) => {
  try {
    const results = await q(
      "SELECT brand_id, brand_name, logo_url FROM brands WHERE is_active = 1 ORDER BY brand_name ASC",
    );
    res.json(results);
  } catch (err) {
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.post("/api/brands", async (req, res) => {
  try {
    const { brand_name, logo_url, description } = req.body;
    if (!brand_name) {
      return res.status(400).json({ message: "Thiếu tên hãng xe!" });
    }
    const result = await q(
      "INSERT INTO brands (brand_name, logo_url, description, is_active) VALUES (?, ?, ?, 1)",
      [brand_name.trim(), logo_url || null, description || null],
    );
    res.status(201).json({ message: "Đã thêm hãng xe", brand_id: result.insertId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Tên hãng xe đã tồn tại!" });
    }
    res.status(500).json({ message: err.message, error: err.message });
  }
});

const resolveBrandId = async (brandId) => {
  if (brandId) return brandId;
  const existing = await q(
    "SELECT brand_id FROM brands WHERE brand_name = 'Chưa phân loại' LIMIT 1",
  );
  if (existing.length) return existing[0].brand_id;
  const created = await q(
    "INSERT INTO brands (brand_name, is_active) VALUES ('Chưa phân loại', 1)",
  );
  return created.insertId;
};

app.post("/api/cars", async (req, res) => {
  try {
    const {
      vehicle_name,
      vehicle_type,
      price,
      stock_quantity = 10,
      brand_id,
      model_year,
      short_description,
      description,
      engine_capacity_cc,
      fuel_type,
      transmission,
      seat_count,
      is_test_ride_available,
      image_url,
    } = req.body;

    if (!vehicle_name || price == null) {
      return res.status(400).json({ message: "Thiếu tên xe hoặc giá!" });
    }

    const type = ["motorcycle", "car"].includes(vehicle_type)
      ? vehicle_type
      : "car";

    const slug = `${slugify(vehicle_name)}-${Date.now()}`;
    const resolvedBrandId = await resolveBrandId(brand_id);

    const result = await q(
      `INSERT INTO vehicles
        (brand_id, vehicle_type, vehicle_name, slug, model_year, short_description,
         description, engine_capacity_cc, fuel_type, transmission, seat_count,
         is_test_ride_available, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        resolvedBrandId,
        type,
        vehicle_name,
        slug,
        model_year || null,
        short_description || null,
        description || null,
        engine_capacity_cc || null,
        fuel_type || null,
        transmission || null,
        seat_count || null,
        is_test_ride_available ? 1 : 0,
      ],
    );

    const vehicleId = result.insertId;
    const variantSku = `VAR-${vehicleId}-${Date.now()}`;

    await q(
      `INSERT INTO vehicle_variants
        (vehicle_id, variant_name, sku, retail_price, deposit_amount, stock_quantity, is_active)
       VALUES (?, 'Bản tiêu chuẩn', ?, ?, 0, ?, 1)`,
      [vehicleId, variantSku, price, Number(stock_quantity) || 0],
    );

    if (image_url) {
      await q(
        `INSERT INTO vehicle_images (vehicle_id, image_url, is_primary, sort_order)
         VALUES (?, ?, 1, 0)`,
        [vehicleId, image_url],
      );
    }

    res.status(201).json({ message: "Đã thêm xe mới", vehicle_id: vehicleId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Tên xe đã tồn tại (trùng slug)!" });
    }
    console.error("Lỗi thêm xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.put("/api/cars/:id", async (req, res) => {
  try {
    const vehicleId = req.params.id;
    const existing = await q(
      "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
      [vehicleId],
    );
    if (!existing.length) {
      return res.status(404).json({ message: "Không tìm thấy xe" });
    }

    const {
      vehicle_name,
      vehicle_type,
      price,
      stock_quantity,
      brand_id,
      model_year,
      short_description,
      description,
      engine_capacity_cc,
      fuel_type,
      transmission,
      seat_count,
      is_test_ride_available,
      image_url,
      is_active,
    } = req.body;

    const type =
      vehicle_type != null
        ? ["motorcycle", "car"].includes(vehicle_type)
          ? vehicle_type
          : null
        : null;

    await q(
      `UPDATE vehicles SET
        vehicle_name = COALESCE(?, vehicle_name),
        vehicle_type = COALESCE(?, vehicle_type),
        brand_id = COALESCE(?, brand_id),
        model_year = COALESCE(?, model_year),
        short_description = COALESCE(?, short_description),
        description = COALESCE(?, description),
        engine_capacity_cc = COALESCE(?, engine_capacity_cc),
        fuel_type = COALESCE(?, fuel_type),
        transmission = COALESCE(?, transmission),
        seat_count = COALESCE(?, seat_count),
        is_test_ride_available = COALESCE(?, is_test_ride_available),
        is_active = COALESCE(?, is_active)
       WHERE vehicle_id = ?`,
      [
        vehicle_name ?? null,
        type,
        brand_id ?? null,
        model_year ?? null,
        short_description ?? null,
        description ?? null,
        engine_capacity_cc ?? null,
        fuel_type ?? null,
        transmission ?? null,
        seat_count ?? null,
        is_test_ride_available == null ? null : is_test_ride_available ? 1 : 0,
        is_active ?? null,
        vehicleId,
      ],
    );

    if (price != null || stock_quantity != null) {
      const variants = await q(
        `SELECT variant_id FROM vehicle_variants
         WHERE vehicle_id = ? AND is_active = 1
         ORDER BY variant_id ASC LIMIT 1`,
        [vehicleId],
      );
      if (variants.length) {
        await q(
          `UPDATE vehicle_variants SET
             retail_price = COALESCE(?, retail_price),
             stock_quantity = COALESCE(?, stock_quantity)
           WHERE variant_id = ?`,
          [price ?? null, stock_quantity ?? null, variants[0].variant_id],
        );
      } else {
        const variantSku = `VAR-${vehicleId}-${Date.now()}`;
        await q(
          `INSERT INTO vehicle_variants
            (vehicle_id, variant_name, sku, retail_price, deposit_amount, stock_quantity, is_active)
           VALUES (?, 'Bản tiêu chuẩn', ?, ?, 0, ?, 1)`,
          [vehicleId, variantSku, price ?? 0, stock_quantity ?? 10],
        );
      }
    }

    if (image_url) {
      const images = await q(
        `SELECT image_id FROM vehicle_images
         WHERE vehicle_id = ? AND is_primary = 1 LIMIT 1`,
        [vehicleId],
      );
      if (images.length) {
        await q("UPDATE vehicle_images SET image_url = ? WHERE image_id = ?", [
          image_url,
          images[0].image_id,
        ]);
      } else {
        await q(
          `INSERT INTO vehicle_images (vehicle_id, image_url, is_primary, sort_order)
           VALUES (?, ?, 1, 0)`,
          [vehicleId, image_url],
        );
      }
    }

    res.json({ message: "Cập nhật xe thành công" });
  } catch (err) {
    console.error("Lỗi cập nhật xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.delete("/api/cars/:id", async (req, res) => {
  try {
    const rows = await q("SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?", [
      req.params.id,
    ]);
    if (!rows.length) {
      return res.status(404).json({ message: "Không tìm thấy xe" });
    }

    await q("UPDATE vehicles SET is_active = 0 WHERE vehicle_id = ?", [
      req.params.id,
    ]);

    res.json({ message: "Đã xoá xe thành công" });
  } catch (err) {
    console.error("Lỗi xoá xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

// =========================================================
// SPARE PARTS (Nhân viên phụ tùng + Admin)
// =========================================================
app.get("/api/parts", async (req, res) => {
  try {
    const { q: search, low_stock } = req.query;
    let sql = `SELECT * FROM spare_parts WHERE is_active = 1`;
    const params = [];

    if (search) {
      sql += ` AND (part_name LIKE ? OR sku LIKE ? OR category LIKE ?)`;
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (low_stock === "1" || low_stock === "true") {
      sql += ` AND stock_quantity <= 10`;
    }
    sql += ` ORDER BY part_name ASC`;

    const results = await q(sql, params);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/parts/:id", async (req, res) => {
  try {
    const rows = await q("SELECT * FROM spare_parts WHERE part_id = ?", [
      req.params.id,
    ]);
    if (!rows.length)
      return res.status(404).json({ message: "Không tìm thấy phụ tùng" });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/parts", async (req, res) => {
  try {
    const {
      part_name,
      sku,
      category,
      description,
      price,
      stock_quantity = 0,
      brand_id,
      image_url,
      requires_installation = 0,
    } = req.body;

    if (!part_name || !sku || price == null) {
      return res.status(400).json({ message: "Thiếu tên, SKU hoặc giá!" });
    }

    const result = await q(
      `INSERT INTO spare_parts
        (brand_id, part_name, sku, category, description, price, stock_quantity, image_url, requires_installation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        brand_id || null,
        part_name,
        sku,
        category || null,
        description || null,
        price,
        stock_quantity,
        image_url || null,
        requires_installation ? 1 : 0,
      ],
    );

    res
      .status(201)
      .json({ message: "Đã thêm phụ tùng", part_id: result.insertId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "SKU đã tồn tại!" });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/parts/:id/stock", async (req, res) => {
  try {
    const partId = req.params.id;
    const { type, quantity, note } = req.body;

    if (!["in", "out"].includes(type) || !quantity || quantity <= 0) {
      return res
        .status(400)
        .json({ message: "type phải là in/out và quantity > 0" });
    }

    const rows = await q(
      "SELECT part_id, stock_quantity, part_name FROM spare_parts WHERE part_id = ?",
      [partId],
    );
    if (!rows.length)
      return res.status(404).json({ message: "Không tìm thấy phụ tùng" });

    const current = rows[0].stock_quantity;
    const next =
      type === "in" ? current + Number(quantity) : current - Number(quantity);
    if (next < 0) {
      return res.status(400).json({ message: "Không đủ tồn kho để xuất!" });
    }

    await q("UPDATE spare_parts SET stock_quantity = ? WHERE part_id = ?", [
      next,
      partId,
    ]);

    res.json({
      message: type === "in" ? "Nhập kho thành công" : "Xuất kho thành công",
      part_id: Number(partId),
      part_name: rows[0].part_name,
      previous_stock: current,
      stock_quantity: next,
      note: note || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/parts/:id", async (req, res) => {
  try {
    const {
      part_name,
      category,
      description,
      price,
      stock_quantity,
      is_active,
      image_url,
    } = req.body;

    await q(
      `UPDATE spare_parts SET
        part_name = COALESCE(?, part_name),
        category = COALESCE(?, category),
        description = COALESCE(?, description),
        price = COALESCE(?, price),
        stock_quantity = COALESCE(?, stock_quantity),
        is_active = COALESCE(?, is_active),
        image_url = COALESCE(?, image_url)
       WHERE part_id = ?`,
      [
        part_name ?? null,
        category ?? null,
        description ?? null,
        price ?? null,
        stock_quantity ?? null,
        is_active ?? null,
        image_url ?? null,
        req.params.id,
      ],
    );
    res.json({ message: "Cập nhật phụ tùng thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/parts/:id", async (req, res) => {
  try {
    const rows = await q(
      "SELECT part_id FROM spare_parts WHERE part_id = ?",
      [req.params.id],
    );
    if (!rows.length) {
      return res.status(404).json({ message: "Không tìm thấy phụ tùng" });
    }

    await q("UPDATE spare_parts SET is_active = 0 WHERE part_id = ?", [
      req.params.id,
    ]);

    res.json({ message: "Đã xoá phụ tùng thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================
// ADMIN / STAFF
// =========================================================

app.get("/api/admin/customers", async (req, res) => {
  try {
    const results = await q(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.plain_password, u.is_active, u.created_at, r.role_code
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE r.role_code = 'customer'
       ORDER BY u.user_id DESC`,
    );
    res.json(results);
  } catch (err) {
    console.error("Lỗi lấy danh sách khách hàng:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/admin/staff", async (req, res) => {
  try {
    const results = await q(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.plain_password, u.is_active, r.role_code, r.role_name
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE r.role_code != 'customer'
       ORDER BY r.role_code, u.full_name`,
    );
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/admin/staff", async (req, res) => {
  try {
    const { full_name, email, phone, password, role_code } = req.body;

    if (!full_name || !email || !phone || !password || !role_code) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập đầy đủ thông tin nhân viên!" });
    }

    if (!/^\d{10}$/.test(phone.trim())) {
      return res
        .status(400)
        .json({ message: "Số điện thoại phải đúng 10 chữ số!" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự!" });
    }

    const existing = await q(
      "SELECT user_id FROM users WHERE email = ? OR phone = ? LIMIT 1",
      [email.trim().toLowerCase(), phone.trim()],
    );
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ message: "Email hoặc số điện thoại đã tồn tại!" });
    }

    const targetCodes =
      role_code === "sales" ? ["sales", "sale"] : [role_code];
    const roles = await q(
      `SELECT role_id FROM roles WHERE role_code IN (${targetCodes.map(() => "?").join(",")}) LIMIT 1`,
      targetCodes,
    );

    if (!roles.length) {
      return res
        .status(400)
        .json({ message: `Không tìm thấy vai trò '${role_code}' trong DB!` });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await q(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, plain_password, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        roles[0].role_id,
        full_name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        passwordHash,
        password,
      ],
    );

    res.status(201).json({
      message: "Tạo tài khoản nhân viên thành công!",
      user_id: result.insertId,
    });
  } catch (err) {
    console.error("Lỗi tạo nhân viên:", err);
    res.status(500).json({ message: err.message });
  }
});

app.patch("/api/admin/users/:id/password", async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự!" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await q(
      "UPDATE users SET password_hash = ?, plain_password = ? WHERE user_id = ?",
      [passwordHash, password, req.params.id],
    );

    res.json({ message: "Đã cập nhật mật khẩu thành công!" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get("/api/roles", async (req, res) => {
  try {
    const results = await q(
      "SELECT role_id, role_code, role_name, description FROM roles ORDER BY role_id",
    );
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================
// ORDERS / PAYMENTS / DEPOSIT / INVENTORY & REVENUE REPORTS
// =========================================================

// Helper: Trừ hoặc hoàn tồn kho cho danh sách sản phẩm trong đơn hàng
const adjustStockForItems = async (items = [], direction = "deduct") => {
  // direction: "deduct" (trừ khi đặt) | "restore" (hoàn lại khi hủy)
  const sign = direction === "deduct" ? -1 : 1;

  for (const item of items) {
    const qty = Math.max(1, Number(item.qty || item.quantity || 1));
    const itemType = item.item_type; // 'vehicle' | 'spare_part'
    const rawId = item.part_id || item.vehicle_id || item.variant_id || item.id;
    const itemName = (item.name || "").trim();

    if (itemType === "spare_part" || item.part_id) {
      let rows = [];
      if (
        item.part_id ||
        (!item.vehicle_id && rawId && !String(rawId).startsWith("car-"))
      ) {
        const numericId = Number(String(rawId).replace(/[^\d]/g, ""));
        if (numericId) {
          rows = await q(
            "SELECT part_id, part_name, stock_quantity FROM spare_parts WHERE part_id = ? LIMIT 1",
            [numericId],
          );
        }
      }
      if (!rows.length && itemName) {
        rows = await q(
          "SELECT part_id, part_name, stock_quantity FROM spare_parts WHERE part_name = ? LIMIT 1",
          [itemName],
        );
      }

      if (rows.length) {
        const part = rows[0];
        if (direction === "deduct" && Number(part.stock_quantity) < qty) {
          throw new Error(
            `Phụ tùng "${part.part_name}" chỉ còn ${part.stock_quantity} sản phẩm trong kho!`,
          );
        }
        const nextStock = Math.max(0, Number(part.stock_quantity) + sign * qty);
        await q("UPDATE spare_parts SET stock_quantity = ? WHERE part_id = ?", [
          nextStock,
          part.part_id,
        ]);
      }
    } else {
      let rows = [];
      if (item.variant_id) {
        rows = await q(
          `SELECT vv.variant_id, vv.stock_quantity, v.vehicle_name
           FROM vehicle_variants vv
           JOIN vehicles v ON vv.vehicle_id = v.vehicle_id
           WHERE vv.variant_id = ? LIMIT 1`,
          [item.variant_id],
        );
      }
      if (!rows.length && (item.vehicle_id || rawId)) {
        const numericId = Number(
          String(item.vehicle_id || rawId).replace(/[^\d]/g, ""),
        );
        if (numericId) {
          rows = await q(
            `SELECT vv.variant_id, vv.stock_quantity, v.vehicle_name
             FROM vehicle_variants vv
             JOIN vehicles v ON vv.vehicle_id = v.vehicle_id
             WHERE v.vehicle_id = ? AND vv.is_active = 1
             ORDER BY vv.variant_id ASC LIMIT 1`,
            [numericId],
          );
        }
      }
      if (!rows.length && itemName) {
        rows = await q(
          `SELECT vv.variant_id, vv.stock_quantity, v.vehicle_name
           FROM vehicle_variants vv
           JOIN vehicles v ON vv.vehicle_id = v.vehicle_id
           WHERE v.vehicle_name = ? AND vv.is_active = 1
           ORDER BY vv.variant_id ASC LIMIT 1`,
          [itemName],
        );
      }

      if (rows.length) {
        const variant = rows[0];
        if (direction === "deduct" && Number(variant.stock_quantity) < qty) {
          throw new Error(
            `Xe "${variant.vehicle_name}" chỉ còn ${variant.stock_quantity} chiếc trong kho!`,
          );
        }
        const nextStock = Math.max(
          0,
          Number(variant.stock_quantity) + sign * qty,
        );
        await q(
          "UPDATE vehicle_variants SET stock_quantity = ? WHERE variant_id = ?",
          [nextStock, variant.variant_id],
        );
      }
    }
  }
};

// Helper: Ghi giao dịch vào bảng `payments` (tự nhận diện cột amount / payment_amount)
const logPaymentTransaction = async (
  orderId,
  amount,
  status = "success",
  method = "transfer",
) => {
  if (!amount || amount <= 0) return;
  try {
    const cols = await q(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments'`,
    );
    if (!cols.length) {
      console.warn(
        "Bảng `payments` chưa tồn tại trong database -> không thể ghi lịch sử thanh toán. Hãy tạo bảng `payments` trước.",
      );
      return;
    }

    const colNames = cols.map((c) => c.COLUMN_NAME.toLowerCase());
    const insertCols = ["order_id"];
    const insertVals = [orderId];

    if (colNames.includes("payment_code")) {
      insertCols.push("payment_code");
      insertVals.push(`PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
    }
    if (colNames.includes("amount")) {
      insertCols.push("amount");
      insertVals.push(amount);
    } else if (colNames.includes("payment_amount")) {
      insertCols.push("payment_amount");
      insertVals.push(amount);
    }
    if (colNames.includes("payment_method")) {
      insertCols.push("payment_method");
      insertVals.push(method || "transfer");
    }
    if (colNames.includes("payment_status")) {
      insertCols.push("payment_status");
      insertVals.push(status);
    }
    if (colNames.includes("paid_at") && status === "success") {
      insertCols.push("paid_at");
      insertVals.push(new Date());
    }

    const placeholders = insertCols.map(() => "?").join(", ");
    await q(
      `INSERT INTO payments (${insertCols.join(", ")}) VALUES (${placeholders})`,
      insertVals,
    );
  } catch (err) {
    console.warn("Bỏ qua ghi log bảng payments:", err.message);
  }
};

// Tính toán lại trạng thái thanh toán từ tổng tiền và tiền đã trả
const computePaymentState = (totalAmount, paidAmount) => {
  const total = Math.max(0, Number(totalAmount) || 0);
  const paid =
    total > 0
      ? Math.min(total, Math.max(0, Number(paidAmount) || 0))
      : Math.max(0, Number(paidAmount) || 0);
  const remaining = Math.max(0, total - paid);

  let payment_status = "unpaid";
  if (total > 0 && paid >= total) {
    payment_status = "paid";
  } else if (paid > 0) {
    payment_status = "deposited";
  }

  return { total, paid, remaining, payment_status };
};

// 1. Tạo đơn đặt hàng mới (hỗ trợ đặt cọc ngay khi đặt + tự động trừ tồn kho)
app.post("/api/orders", async (req, res) => {
  try {
    const {
      customer_id,
      customer_name,
      customer_phone,
      order_type,
      total_amount,
      price,
      amount,
      paid_amount,
      deposit_amount,
      payment_method,
      items = [],
      note = null,
    } = req.body;

    if (!customer_id || !customer_name || !customer_phone) {
      return res.status(400).json({
        message: "Dữ liệu khách hàng không hợp lệ hoặc thiếu số điện thoại!",
      });
    }

    // Kiểm tra và trừ tồn kho trước khi lưu đơn
    if (Array.isArray(items) && items.length > 0) {
      await adjustStockForItems(items, "deduct");
    }

    const validType = ["vehicle", "spare_part", "service"].includes(order_type)
      ? order_type
      : "vehicle";

    const rawTotal = total_amount ?? price ?? amount ?? 0;
    const rawPaid = paid_amount ?? deposit_amount ?? 0;

    const { total, paid, remaining, payment_status } = computePaymentState(
      rawTotal,
      rawPaid,
    );

    const orderCode = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const result = await q(
      `INSERT INTO orders (
        order_code,
        customer_id,
        customer_name,
        customer_phone,
        order_type,
        order_status,
        total_amount,
        paid_amount,
        remaining_amount,
        payment_status,
        items_json,
        note
      ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      [
        orderCode,
        customer_id,
        customer_name,
        customer_phone,
        validType,
        total,
        paid,
        remaining,
        payment_status,
        Array.isArray(items) && items.length > 0 ? JSON.stringify(items) : null,
        note,
      ],
    );

    if (paid > 0) {
      await logPaymentTransaction(
        result.insertId,
        paid,
        "success",
        payment_method,
      );
    }

    // Ghi nhận giao dịch đang chờ xác nhận cho phần còn lại (theo phương thức khách chọn khi đặt hàng)
    // -> giúp "Lịch sử thanh toán" có dữ liệu để Kế toán xác nhận thu, thay vì luôn trống.
    if (remaining > 0) {
      await logPaymentTransaction(
        result.insertId,
        remaining,
        "pending",
        payment_method,
      );
    }

    return res.status(201).json({
      message: "Đặt hàng thành công và đã cập nhật tồn kho!",
      order_id: result.insertId,
      order_code: orderCode,
      total_amount: total,
      paid_amount: paid,
      remaining_amount: remaining,
      payment_status,
    });
  } catch (error) {
    console.error("Lỗi tạo đơn hàng:", error);
    return res.status(400).json({
      message: error.message || "Không thể tạo đơn hàng!",
      error: error.message,
    });
  }
});

// 2. Lấy danh sách đơn hàng (kèm thông tin đã cọc / còn lại)
app.get("/api/orders", async (req, res) => {
  try {
    const { status, type, payment_status } = req.query;
    let sql = "SELECT * FROM orders WHERE 1=1";
    const params = [];

    if (status) {
      sql += " AND order_status = ?";
      params.push(status);
    }
    if (type) {
      sql += " AND order_type = ?";
      params.push(type);
    }
    if (payment_status) {
      sql += " AND payment_status = ?";
      params.push(payment_status);
    }

    sql += " ORDER BY created_at DESC LIMIT 200";
    const results = await q(sql, params);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Ghi nhận đặt cọc / thanh toán thêm cho đơn hàng (Admin / Kế toán / Sales)
const handleOrderPaymentUpdate = async (req, res) => {
  try {
    const orderId = req.params.id;
    const { amount, paid_amount, note } = req.body;

    const rows = await q("SELECT * FROM orders WHERE order_id = ? LIMIT 1", [
      orderId,
    ]);
    if (!rows.length) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
    }

    const order = rows[0];
    if (order.order_status === "cancelled") {
      return res
        .status(400)
        .json({ message: "Không thể thanh toán cho đơn hàng đã huỷ!" });
    }

    const currentPaid = Number(order.paid_amount) || 0;
    let nextPaidInput = currentPaid;
    let addedDelta = 0;

    if (paid_amount !== undefined && paid_amount !== null) {
      nextPaidInput = Number(paid_amount) || 0;
      addedDelta = Math.max(0, nextPaidInput - currentPaid);
    } else {
      addedDelta = Number(amount) || 0;
      if (addedDelta <= 0) {
        return res
          .status(400)
          .json({ message: "Số tiền thanh toán phải lớn hơn 0!" });
      }
      nextPaidInput = currentPaid + addedDelta;
    }

    const { total, paid, remaining, payment_status } = computePaymentState(
      order.total_amount,
      nextPaidInput,
    );

    const updatedNote = note
      ? [order.note, note].filter(Boolean).join(" | ")
      : order.note;

    await q(
      `UPDATE orders
       SET paid_amount = ?,
           remaining_amount = ?,
           payment_status = ?,
           note = ?
       WHERE order_id = ?`,
      [paid, remaining, payment_status, updatedNote, orderId],
    );

    if (addedDelta > 0) {
      await logPaymentTransaction(orderId, addedDelta, "success");
    }

    return res.json({
      message:
        payment_status === "paid"
          ? "Đã thanh toán đủ 100% đơn hàng!"
          : "Đã cập nhật tiền đặt cọc!",
      order_id: Number(orderId),
      total_amount: total,
      paid_amount: paid,
      remaining_amount: remaining,
      payment_status,
    });
  } catch (err) {
    console.error("Lỗi cập nhật thanh toán đơn hàng:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
};

app.put("/api/orders/:id/payment", handleOrderPaymentUpdate);
app.patch("/api/orders/:id/payment", handleOrderPaymentUpdate);

// 4. Cập nhật trạng thái đơn hàng (tự hoàn lại tồn kho nếu hủy đơn)
app.patch("/api/orders/:id/status", async (req, res) => {
  try {
    const { order_status } = req.body;
    const allowed = [
      "pending",
      "confirmed",
      "processing",
      "completed",
      "cancelled",
    ];
    if (!allowed.includes(order_status)) {
      return res
        .status(400)
        .json({ message: "Trạng thái đơn hàng không hợp lệ!" });
    }

    const rows = await q("SELECT * FROM orders WHERE order_id = ? LIMIT 1", [
      req.params.id,
    ]);
    if (!rows.length) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
    }

    const order = rows[0];
    if (
      order.order_status !== "cancelled" &&
      order_status === "cancelled" &&
      order.items_json
    ) {
      try {
        const parsedItems = JSON.parse(order.items_json);
        if (Array.isArray(parsedItems) && parsedItems.length > 0) {
          await adjustStockForItems(parsedItems, "restore");
        }
      } catch (e) {
        console.warn("Không thể parse items_json để hoàn kho:", e.message);
      }
    }

    await q("UPDATE orders SET order_status = ? WHERE order_id = ?", [
      order_status,
      req.params.id,
    ]);

    res.json({ message: "Cập nhật trạng thái đơn hàng thành công!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Danh sách giao dịch thanh toán
app.get("/api/payments", async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT p.*, o.order_code, o.customer_name, o.order_type,
             o.total_amount, o.paid_amount, o.remaining_amount,
             o.payment_status AS order_payment_status
      FROM payments p
      JOIN orders o ON p.order_id = o.order_id
      WHERE 1=1`;
    const params = [];
    if (status) {
      sql += " AND p.payment_status = ?";
      params.push(status);
    }
    sql += " ORDER BY p.created_at DESC LIMIT 200";
    const results = await q(sql, params);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Duyệt trạng thái thanh toán -> tự động cộng vào doanh thu đơn hàng
app.patch("/api/payments/:id/status", async (req, res) => {
  try {
    const { payment_status } = req.body;
    const allowed = ["pending", "success", "failed", "refunded"];
    if (!allowed.includes(payment_status)) {
      return res.status(400).json({ message: "Trạng thái không hợp lệ" });
    }

    const payRows = await q("SELECT * FROM payments WHERE payment_id = ? LIMIT 1", [
      req.params.id,
    ]);
    if (!payRows.length) {
      return res.status(404).json({ message: "Không tìm thấy giao dịch thanh toán" });
    }

    const payment = payRows[0];
    const payAmount = Number(payment.amount ?? payment.payment_amount ?? 0);

    await q(
      `UPDATE payments
       SET payment_status = ?, paid_at = IF(? = 'success', NOW(), paid_at)
       WHERE payment_id = ?`,
      [payment_status, payment_status, req.params.id],
    );

    // Nếu chuyển từ chưa duyệt sang 'success' thì cộng tiền vào đơn hàng tương ứng
    if (
      payment.payment_status !== "success" &&
      payment_status === "success" &&
      payAmount > 0
    ) {
      const orderRows = await q(
        "SELECT * FROM orders WHERE order_id = ? LIMIT 1",
        [payment.order_id],
      );
      if (orderRows.length) {
        const order = orderRows[0];
        const {
          paid,
          remaining,
          payment_status: nextOrderPayStatus,
        } = computePaymentState(
          order.total_amount,
          (Number(order.paid_amount) || 0) + payAmount,
        );
        await q(
          `UPDATE orders
           SET paid_amount = ?, remaining_amount = ?, payment_status = ?
           WHERE order_id = ?`,
          [paid, remaining, nextOrderPayStatus, payment.order_id],
        );
      }
    }

    res.json({ message: "Cập nhật trạng thái thanh toán thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Báo cáo & Doanh thu Admin (tính cả tiền đặt cọc + tiền thanh toán đủ)
app.get("/api/admin/reports", async (req, res) => {
  try {
    const summaryRows = await q(`
      SELECT
        COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_order_value,
        COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN paid_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN remaining_amount ELSE 0 END), 0) AS total_receivable,
        COUNT(CASE WHEN order_status != 'cancelled' THEN 1 END) AS total_orders,
        COUNT(CASE WHEN order_status != 'cancelled' AND payment_status = 'unpaid' THEN 1 END) AS unpaid_orders,
        COUNT(CASE WHEN order_status != 'cancelled' AND payment_status = 'deposited' THEN 1 END) AS deposited_orders,
        COUNT(CASE WHEN order_status != 'cancelled' AND payment_status = 'paid' THEN 1 END) AS paid_orders
      FROM orders
    `);

    const byType = await q(`
      SELECT
        order_type,
        COUNT(*) AS order_count,
        COALESCE(SUM(total_amount), 0) AS total_value,
        COALESCE(SUM(paid_amount), 0) AS revenue,
        COALESCE(SUM(remaining_amount), 0) AS receivable
      FROM orders
      WHERE order_status != 'cancelled'
      GROUP BY order_type
    `);

    const dailyReport = await q(`
      SELECT
        DATE(created_at) AS report_date,
        COUNT(*) AS order_count,
        COALESCE(SUM(total_amount), 0) AS total_order_value,
        COALESCE(SUM(paid_amount), 0) AS actual_revenue,
        COALESCE(SUM(remaining_amount), 0) AS pending_balance,
        COUNT(CASE WHEN payment_status = 'deposited' THEN 1 END) AS deposited_count,
        COUNT(CASE WHEN payment_status = 'paid' THEN 1 END) AS paid_count
      FROM orders
      WHERE order_status != 'cancelled'
      GROUP BY DATE(created_at)
      ORDER BY report_date DESC
      LIMIT 30
    `);

    res.json({
      summary: summaryRows[0],
      byType,
      dailyReport,
    });
  } catch (err) {
    console.error("Lỗi lấy báo cáo doanh thu:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

// =========================================================
// TẠO LỊCH HẸN TỪ KHÁCH HÀNG (TỰ ĐỘNG PHÂN CÔNG KỸ THUẬT VIÊN)
// =========================================================
app.post("/api/appointments", async (req, res) => {
  try {
    const { customer_id, customer_phone, car, service, date, note } = req.body;

    if (!customer_id || !customer_phone || !car || !service || !date) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin đặt lịch!",
      });
    }

    const customers = await q(
      `SELECT u.user_id
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE u.user_id = ? AND r.role_code = 'customer'
       LIMIT 1`,
      [customer_id],
    );

    if (!customers.length) {
      return res.status(400).json({
        message: "Không tìm thấy tài khoản khách hàng!",
      });
    }

    const serviceMap = {
      "Bảo dưỡng định kỳ": "Bao duong",
      "Kiểm tra động cơ": "Sua chua",
      "Kiểm tra phanh & lốp": "Sua chua",
      "Lắp đặt phụ kiện": "Lap dat phu tung",
      Khác: "Sua chua",
    };

    const serviceName = serviceMap[service];
    if (!serviceName) {
      return res.status(400).json({
        message: "Dịch vụ không hợp lệ!",
      });
    }

    const serviceRows = await q(
      `SELECT service_type_id
       FROM service_types
       WHERE service_name = ?
       LIMIT 1`,
      [serviceName],
    );

    if (!serviceRows.length) {
      return res.status(400).json({
        message: "Không tìm thấy loại dịch vụ trong database!",
      });
    }

    let appointmentType = "repair";
    if (service === "Bảo dưỡng định kỳ") {
      appointmentType = "maintenance";
    } else if (service === "Lắp đặt phụ kiện") {
      appointmentType = "installation";
    }

    const techRows = await q(
      `SELECT u.user_id, u.full_name,
              COUNT(a.appointment_id) AS active_jobs
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN appointments a
         ON a.assigned_employee_id = u.user_id
         AND a.appointment_status IN ('pending', 'confirmed', 'in_progress')
       WHERE r.role_code = 'technician' AND u.is_active = 1
       GROUP BY u.user_id, u.full_name
       ORDER BY active_jobs ASC, u.user_id ASC
       LIMIT 1`,
    );

    const assignedTechId = techRows.length ? techRows[0].user_id : null;
    const initialStatus = assignedTechId ? "confirmed" : "pending";

    const appointmentCode = `NA-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const customerNote = `Dòng xe: ${car}. Ghi chú: ${note || "Không có"}`;

    const result = await q(
      `INSERT INTO appointments (
        appointment_code,
        customer_id,
        service_type_id,
        assigned_employee_id,
        appointment_type,
        appointment_status,
        appointment_at,
        customer_phone,
        customer_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        appointmentCode,
        customer_id,
        serviceRows[0].service_type_id,
        assignedTechId,
        appointmentType,
        initialStatus,
        `${date} 09:00:00`,
        customer_phone,
        customerNote,
      ],
    );

    return res.status(201).json({
      message: "Đặt lịch thành công!",
      appointment_id: result.insertId,
      appointment_code: appointmentCode,
      assigned_technician: techRows.length ? techRows[0].full_name : null,
    });
  } catch (error) {
    console.error("Lỗi tạo lịch hẹn:", error);
    return res.status(500).json({
      message: "Không thể tạo lịch hẹn!",
      error: error.message,
    });
  }
});

// =========================================================
// APPOINTMENTS (kỹ thuật / sales)
// =========================================================
app.get("/api/appointments", async (req, res) => {
  try {
    const { status, employee_id, type } = req.query;
    let sql = `
      SELECT a.*, st.service_name, v.vehicle_name, u.full_name AS customer_name
      FROM appointments a
      LEFT JOIN service_types st ON a.service_type_id = st.service_type_id
      LEFT JOIN vehicles v ON a.vehicle_id = v.vehicle_id
      LEFT JOIN users u ON a.customer_id = u.user_id
      WHERE 1=1`;
    const params = [];
    if (status) {
      sql += " AND a.appointment_status = ?";
      params.push(status);
    }
    if (employee_id) {
      sql += " AND a.assigned_employee_id = ?";
      params.push(employee_id);
    }
    if (type) {
      sql += " AND a.appointment_type = ?";
      params.push(type);
    }
    sql += " ORDER BY a.appointment_at DESC LIMIT 200";
    const results = await q(sql, params);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/appointments/:id/status", async (req, res) => {
  try {
    const { appointment_status, assigned_employee_id } = req.body;
    await q(
      `UPDATE appointments SET
        appointment_status = COALESCE(?, appointment_status),
        assigned_employee_id = COALESCE(?, assigned_employee_id)
       WHERE appointment_id = ?`,
      [appointment_status ?? null, assigned_employee_id ?? null, req.params.id],
    );
    res.json({ message: "Cập nhật lịch hẹn thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================
// CONSULTATION / LEADS
// =========================================================
app.get("/api/consultations", async (req, res) => {
  try {
    const { status } = req.query;
    let sql = "SELECT * FROM consultation_requests WHERE 1=1";
    const params = [];
    if (status) {
      sql += " AND request_status = ?";
      params.push(status);
    }
    sql += " ORDER BY created_at DESC LIMIT 200";
    const results = await q(sql, params);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/consultations", async (req, res) => {
  try {
    const {
      customer_id,
      request_type = "other",
      vehicle_id,
      customer_name,
      customer_phone,
      customer_email,
      message,
    } = req.body;

    if (!customer_name || !customer_phone) {
      return res.status(400).json({ message: "Thiếu tên hoặc SĐT khách" });
    }

    const result = await q(
      `INSERT INTO consultation_requests
        (customer_id, request_type, vehicle_id, customer_name, customer_phone, customer_email, message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        customer_id || null,
        request_type,
        vehicle_id || null,
        customer_name,
        customer_phone,
        customer_email || null,
        message || null,
      ],
    );
    res
      .status(201)
      .json({ message: "Đã gửi yêu cầu tư vấn", request_id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/consultations/:id", async (req, res) => {
  try {
    const { request_status, assigned_employee_id, response_note } = req.body;
    await q(
      `UPDATE consultation_requests SET
        request_status = COALESCE(?, request_status),
        assigned_employee_id = COALESCE(?, assigned_employee_id),
        response_note = COALESCE(?, response_note)
       WHERE request_id = ?`,
      [
        request_status ?? null,
        assigned_employee_id ?? null,
        response_note ?? null,
        req.params.id,
      ],
    );
    res.json({ message: "Cập nhật yêu cầu tư vấn thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================
// START
// =========================================================
app.listen(PORT, () => {
  console.log(`Server Backend đang chạy tại http://localhost:${PORT}`);
});