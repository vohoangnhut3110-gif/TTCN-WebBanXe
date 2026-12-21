const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { AsyncLocalStorage } = require("async_hooks");
require("dotenv").config();

const txStorage = new AsyncLocalStorage();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ extended: true, limit: "30mb" }));

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use("/uploads", express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF)!"));
    }
  },
});

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: "+07:00",
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 5,
  idleTimeout: 10000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 5000,
});

db.on("connection", (conn) => {
  conn.query("SET time_zone = '+07:00'");
  conn.on("error", (err) => {
    console.warn(
      "Kết nối MySQL bị ngắt (tự tạo lại khi có request):",
      err.code,
    );
  });
});

db.getConnection((err, conn) => {
  if (err) {
    console.error("Lỗi kết nối Database:", err.message);
    process.exit(1);
  }
  console.log("Đã kết nối thành công với Hostinger MySQL!");
  conn.release();
});

const q = (sql, params = []) =>
  new Promise((resolve, reject) => {
    const runner = txStorage.getStore() || db;
    runner.query(sql, params, (err, results) => {
      if (err) reject(err);
      else resolve(results);
    });
  });

const beginTx = () =>
  new Promise((resolve, reject) => {
    db.getConnection((err, conn) => {
      if (err) return reject(err);
      conn.beginTransaction((txErr) => {
        if (txErr) {
          conn.release();
          return reject(txErr);
        }
        txStorage.enterWith(conn);
        resolve();
      });
    });
  });

const commitTx = () =>
  new Promise((resolve, reject) => {
    const conn = txStorage.getStore();
    if (!conn) return resolve();
    conn.commit((err) => {
      conn.release();
      txStorage.enterWith(undefined);
      if (err) return reject(err);
      resolve();
    });
  });

const rollbackTx = () =>
  new Promise((resolve) => {
    const conn = txStorage.getStore();
    if (!conn) return resolve();
    conn.rollback(() => {
      conn.release();
      txStorage.enterWith(undefined);
      resolve();
    });
  });

const normalizeRole = (roleCode = "") => {
  const clean = String(roleCode).trim().toLowerCase();
  return clean === "sale" ? "sales" : clean;
};

const requireRoles =
  (allowedRoles = []) =>
  async (req, res, next) => {
    try {
      const rawUserId = req.headers["x-user-id"] || req.body?.actor_user_id;
      const userId = Number(rawUserId);

      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(401).json({
          message: "Thiếu thông tin xác thực tài khoản (x-user-id)!",
        });
      }

      const rows = await q(
        `SELECT u.user_id, u.is_active, r.role_code
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE u.user_id = ?
       LIMIT 1`,
        [userId],
      );

      if (!rows.length || !rows[0].is_active) {
        return res.status(401).json({
          message: "Tài khoản không tồn tại hoặc đã bị khóa!",
        });
      }

      const role = normalizeRole(rows[0].role_code);
      if (!allowedRoles.includes(role)) {
        return res.status(403).json({
          message: "Bạn không có quyền thực hiện thao tác này!",
        });
      }

      req.actor = { user_id: rows[0].user_id, role };
      next();
    } catch (err) {
      console.error("Lỗi kiểm tra quyền:", err);
      return res
        .status(500)
        .json({ message: "Lỗi máy chủ khi kiểm tra quyền!" });
    }
  };

app.get("/api/health", (req, res) => {
  res.json({ message: "Neural Auto API đang hoạt động!", version: "1.2" });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const rawPassword = String(password || "");
    const trimmedPassword = rawPassword.trim();

    const missing = [];
    if (!cleanName) missing.push("họ và tên");
    if (!cleanPhone) missing.push("số điện thoại");
    if (!cleanEmail) missing.push("email");
    if (!trimmedPassword) missing.push("mật khẩu");

    if (missing.length === 4) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập đầy đủ thông tin đăng ký" });
    }

    if (missing.length > 0) {
      return res
        .status(400)
        .json({ message: `Vui lòng nhập ${missing.join(", ")}` });
    }

    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(cleanPhone)) {
      return res
        .status(400)
        .json({ message: "Số điện thoại phải gồm đúng 10 chữ số!" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: "Email không đúng định dạng!" });
    }

    if (trimmedPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự!" });
    }

    const existing = await q("SELECT user_id FROM users WHERE email = ?", [
      cleanEmail,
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

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const result = await q(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [roles[0].role_id, cleanName, cleanEmail, cleanPhone, passwordHash],
    );

    return res.status(201).json({
      message: "Đăng ký thành công!",
      user: {
        user_id: result.insertId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: "customer",
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Lỗi máy chủ khi đăng ký!" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const {
      email,
      phone,
      identifier,
      login,
      emailOrPhone,
      phoneOrEmail,
      username,
      password,
    } = req.body;

    const rawLogin =
      identifier ||
      email ||
      phone ||
      login ||
      emailOrPhone ||
      phoneOrEmail ||
      username;

    const hasLogin = Boolean(rawLogin && String(rawLogin).trim());
    const hasPassword = Boolean(password && String(password).trim());

    if (!hasLogin && !hasPassword) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập tài khoản và mật khẩu" });
    }

    if (!hasLogin) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập số điện thoại hoặc email" });
    }

    if (!hasPassword) {
      return res.status(400).json({ message: "Vui lòng nhập mật khẩu" });
    }

    const loginValue = String(rawLogin).trim().toLowerCase();

    const rows = await q(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.password_hash, u.is_active,
              r.role_code, r.role_name
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE LOWER(u.email) = ? OR u.phone = ?
       LIMIT 1`,
      [loginValue, loginValue],
    );

    if (!rows.length) {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng!" });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: "Tài khoản đã bị khóa!" });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng!" });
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
    res
      .status(201)
      .json({ message: "Đã thêm hãng xe", brand_id: result.insertId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Tên hãng xe đã tồn tại!" });
    }
    res.status(500).json({ message: err.message, error: err.message });
  }
});

const resolveBrandId = async (brandId) => {
  if (brandId) return Number(brandId);
  const existing = await q(
    "SELECT brand_id FROM brands WHERE brand_name = 'Chưa phân loại' LIMIT 1",
  );
  if (existing.length) return existing[0].brand_id;
  const created = await q(
    "INSERT INTO brands (brand_name, is_active) VALUES ('Chưa phân loại', 1)",
  );
  return created.insertId;
};

app.post("/api/cars", upload.single("image"), async (req, res) => {
  try {
    const {
      vehicle_name,
      vehicle_type,
      price,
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

    if (!vehicle_name || price == null || price === "") {
      return res.status(400).json({ message: "Thiếu tên xe hoặc giá!" });
    }

    const type = ["motorcycle", "car"].includes(vehicle_type)
      ? vehicle_type
      : "car";

    const slug = `${slugify(vehicle_name)}-${Date.now()}`;
    const resolvedBrandId = await resolveBrandId(brand_id);
    const testRideFlag =
      is_test_ride_available === true ||
      is_test_ride_available === "true" ||
      is_test_ride_available === "1" ||
      is_test_ride_available === 1
        ? 1
        : 0;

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
        model_year ? Number(model_year) : null,
        short_description || null,
        description || null,
        engine_capacity_cc ? Number(engine_capacity_cc) : null,
        fuel_type || null,
        transmission || null,
        seat_count ? Number(seat_count) : null,
        testRideFlag,
      ],
    );

    const vehicleId = result.insertId;
    const variantSku = `VAR-${vehicleId}-${Date.now()}`;

    await q(
      `INSERT INTO vehicle_variants
        (vehicle_id, variant_name, sku, retail_price, deposit_amount, is_active)
       VALUES (?, 'Bản tiêu chuẩn', ?, ?, 0, 1)`,
      [vehicleId, variantSku, Number(price) || 0],
    );

    const finalImageUrl = req.file
      ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
      : image_url || null;

    if (finalImageUrl) {
      await q(
        `INSERT INTO vehicle_images (vehicle_id, image_url, is_primary, sort_order)
         VALUES (?, ?, 1, 0)`,
        [vehicleId, finalImageUrl],
      );
    }

    res.status(201).json({
      message: "Đã thêm xe mới",
      vehicle_id: vehicleId,
      image_url: finalImageUrl,
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "Tên xe đã tồn tại (trùng slug)!" });
    }
    console.error("Lỗi thêm xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.put("/api/cars/:id", upload.single("image"), async (req, res) => {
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

    const testRideFlag =
      is_test_ride_available == null
        ? null
        : is_test_ride_available === true ||
            is_test_ride_available === "true" ||
            is_test_ride_available === "1" ||
            is_test_ride_available === 1
          ? 1
          : 0;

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
        vehicle_name ? vehicle_name.trim() : null,
        type,
        brand_id ? Number(brand_id) : null,
        model_year ? Number(model_year) : null,
        short_description ?? null,
        description ?? null,
        engine_capacity_cc ? Number(engine_capacity_cc) : null,
        fuel_type ?? null,
        transmission ?? null,
        seat_count ? Number(seat_count) : null,
        testRideFlag,
        is_active ?? null,
        vehicleId,
      ],
    );

    if (price != null && price !== "") {
      const variants = await q(
        `SELECT variant_id FROM vehicle_variants
         WHERE vehicle_id = ? AND is_active = 1
         ORDER BY variant_id ASC LIMIT 1`,
        [vehicleId],
      );
      if (variants.length) {
        await q(
          "UPDATE vehicle_variants SET retail_price = ? WHERE variant_id = ?",
          [Number(price) || 0, variants[0].variant_id],
        );
      } else {
        const variantSku = `VAR-${vehicleId}-${Date.now()}`;
        await q(
          `INSERT INTO vehicle_variants
            (vehicle_id, variant_name, sku, retail_price, deposit_amount, is_active)
           VALUES (?, 'Bản tiêu chuẩn', ?, ?, 0, 1)`,
          [vehicleId, variantSku, Number(price) || 0],
        );
      }
    }

    const finalImageUrl = req.file
      ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
      : image_url || null;

    if (finalImageUrl) {
      const images = await q(
        `SELECT image_id FROM vehicle_images
         WHERE vehicle_id = ? AND is_primary = 1 LIMIT 1`,
        [vehicleId],
      );
      if (images.length) {
        await q("UPDATE vehicle_images SET image_url = ? WHERE image_id = ?", [
          finalImageUrl,
          images[0].image_id,
        ]);
      } else {
        await q(
          `INSERT INTO vehicle_images (vehicle_id, image_url, is_primary, sort_order)
           VALUES (?, ?, 1, 0)`,
          [vehicleId, finalImageUrl],
        );
      }
    }

    res.json({ message: "Cập nhật xe thành công", image_url: finalImageUrl });
  } catch (err) {
    console.error("Lỗi cập nhật xe:", err);
    res.status(500).json({ message: err.message, error: err.message });
  }
});

app.delete("/api/cars/:id", async (req, res) => {
  try {
    const rows = await q(
      "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
      [req.params.id],
    );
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
    const rows = await q("SELECT part_id FROM spare_parts WHERE part_id = ?", [
      req.params.id,
    ]);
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

    if (!/^\d{10}$/.test(String(phone).trim())) {
      return res
        .status(400)
        .json({ message: "Số điện thoại phải gồm đúng 10 chữ số!" });
    }

    if (String(password).trim().length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự!" });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await q("SELECT user_id FROM users WHERE email = ?", [
      cleanEmail,
    ]);
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ message: "Email đã tồn tại trong hệ thống!" });
    }

    const roles = await q(
      "SELECT role_id FROM roles WHERE role_code = ? LIMIT 1",
      [role_code],
    );
    if (!roles.length) {
      return res
        .status(400)
        .json({ message: "Vai trò nhân viên không hợp lệ!" });
    }

    const cleanPassword = String(password).trim();
    const passwordHash = await bcrypt.hash(cleanPassword, 10);

    const result = await q(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, plain_password, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        roles[0].role_id,
        String(full_name).trim(),
        cleanEmail,
        String(phone).trim(),
        passwordHash,
        cleanPassword,
      ],
    );

    return res.status(201).json({
      message: "Tạo tài khoản nhân viên thành công!",
      user_id: result.insertId,
    });
  } catch (err) {
    console.error("Lỗi tạo tài khoản nhân viên:", err);
    return res
      .status(500)
      .json({ message: "Lỗi máy chủ khi tạo nhân viên!", error: err.message });
  }
});

app.delete("/api/admin/staff/:id", async (req, res) => {
  try {
    const userId = req.params.id;

    const rows = await q(
      `SELECT u.user_id, r.role_code
       FROM users u
       JOIN roles r ON u.role_id = r.role_id
       WHERE u.user_id = ?
       LIMIT 1`,
      [userId],
    );

    if (!rows.length) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy tài khoản nhân sự!" });
    }

    if (rows[0].role_code === "customer") {
      return res
        .status(400)
        .json({ message: "Không thể xóa tài khoản khách hàng tại mục này!" });
    }

    const result = await q("DELETE FROM users WHERE user_id = ?", [userId]);

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy tài khoản nhân sự!" });
    }

    return res.json({ message: "Xóa tài khoản nhân sự thành công!" });
  } catch (err) {
    console.error("Lỗi xóa tài khoản nhân sự:", err);
    if (
      err.code === "ER_ROW_IS_REFERENCED_2" ||
      err.code === "ER_ROW_IS_REFERENCED"
    ) {
      return res.status(409).json({
        message:
          "Không thể xóa vì tài khoản này đang được tham chiếu trong đơn hàng/lịch hẹn khác.",
      });
    }
    return res.status(500).json({
      message: "Lỗi máy chủ khi xóa tài khoản nhân sự!",
      error: err.message,
    });
  }
});

app.patch("/api/admin/users/:id/password", async (req, res) => {
  try {
    const userId = req.params.id;
    const { password } = req.body;

    if (!password || String(password).trim().length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu mới phải có ít nhất 6 ký tự!" });
    }

    const cleanPassword = String(password).trim();
    const passwordHash = await bcrypt.hash(cleanPassword, 10);

    const result = await q(
      `UPDATE users
       SET password_hash = ?, plain_password = ?
       WHERE user_id = ?`,
      [passwordHash, cleanPassword, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Không tìm thấy tài khoản!" });
    }

    return res.json({ message: "Đặt lại mật khẩu thành công!" });
  } catch (err) {
    console.error("Lỗi đặt lại mật khẩu:", err);
    return res.status(500).json({
      message: "Lỗi máy chủ khi đặt lại mật khẩu!",
      error: err.message,
    });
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

const CATEGORY_META = {
  motorcycle: { label: "Xe máy", prefix: "Tên xe máy", dbOrderType: "vehicle" },
  car: { label: "Xe ô tô", prefix: "Tên ô tô", dbOrderType: "vehicle" },
  spare_part: {
    label: "Phụ tùng",
    prefix: "Tên phụ tùng",
    dbOrderType: "spare_part",
  },
};

app.post("/api/orders", async (req, res) => {
  try {
    const {
      customer_id,
      customer_name,
      customer_phone,
      customer_email,
      order_type,
      delivery_method,
      delivery_address,
      payment_method,
      items = [],
      subtotal,
      discount_amount = 0,
      total_amount,
      note,
    } = req.body;

    if (!customer_id || !customer_name || !customer_phone) {
      return res.status(400).json({
        message: "Dữ liệu khách hàng không hợp lệ hoặc thiếu số điện thoại!",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Giỏ hàng trống!" });
    }

    const validDelivery = ["pickup", "delivery", "installation"].includes(
      delivery_method,
    )
      ? delivery_method
      : "pickup";

    const validPaymentMethod = [
      "cash",
      "bank_transfer",
      "vnpay",
      "momo",
      "other",
    ].includes(payment_method)
      ? payment_method
      : "bank_transfer";

    // Đơn quét QR chỉ là "nháp chờ thanh toán" (awaiting_payment).
    // Đơn hẹn thanh toán tiền mặt tại showroom có trạng thái "pending",
    // paid_amount = 0, payment_status = 'unpaid' (tuyệt đối không tự thu 50%).
    const initialOrderStatus =
      validPaymentMethod === "bank_transfer" ? "awaiting_payment" : "pending";

    const enrichedItems = [];
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Math.max(0, Number(item.unit_price) || 0);
      const variantId = item.variant_id ? Number(item.variant_id) : null;
      const partId = item.part_id ? Number(item.part_id) : null;
      const rawName = (
        item.name ||
        item.item_name_snapshot ||
        "Sản phẩm"
      ).trim();

      let category = "spare_part";
      let resolvedName = rawName;

      if (partId) {
        category = "spare_part";
      } else if (variantId) {
        const vRows = await q(
          `SELECT v.vehicle_type, v.vehicle_name
           FROM vehicle_variants vv
           JOIN vehicles v ON vv.vehicle_id = v.vehicle_id
           WHERE vv.variant_id = ? LIMIT 1`,
          [variantId],
        );
        if (vRows.length) {
          category =
            vRows[0].vehicle_type === "motorcycle" ? "motorcycle" : "car";
          resolvedName = vRows[0].vehicle_name || rawName;
        } else {
          category = item.vehicle_type === "motorcycle" ? "motorcycle" : "car";
        }
      } else if (order_type === "vehicle" || item.item_type === "vehicle") {
        const byName = await q(
          `SELECT vehicle_type, vehicle_name FROM vehicles WHERE vehicle_name = ? LIMIT 1`,
          [rawName],
        );
        if (byName.length) {
          category =
            byName[0].vehicle_type === "motorcycle" ? "motorcycle" : "car";
          resolvedName = byName[0].vehicle_name || rawName;
        } else {
          category = item.vehicle_type === "motorcycle" ? "motorcycle" : "car";
        }
      }

      enrichedItems.push({
        variantId,
        partId,
        category,
        resolvedName,
        sku: item.sku || null,
        unitPrice,
        qty,
        lineTotal: unitPrice * qty,
      });
    }

    const groupOrder = ["motorcycle", "car", "spare_part"];
    const groups = groupOrder
      .map((cat) => ({
        category: cat,
        meta: CATEGORY_META[cat],
        items: enrichedItems.filter((it) => it.category === cat),
      }))
      .filter((g) => g.items.length > 0);

    const allSubtotal =
      subtotal != null
        ? Number(subtotal)
        : enrichedItems.reduce((sum, it) => sum + it.lineTotal, 0);
    const totalDiscount = Math.max(0, Number(discount_amount) || 0);
    const allTotal =
      total_amount != null
        ? Math.max(0, Number(total_amount))
        : Math.max(0, allSubtotal - totalDiscount);

    await beginTx();

    const createdOrders = [];
    let remainingDiscount = totalDiscount;

    for (let idx = 0; idx < groups.length; idx++) {
      const group = groups[idx];
      const groupSubtotal = group.items.reduce(
        (sum, it) => sum + it.lineTotal,
        0,
      );

      let groupDiscount = 0;
      if (totalDiscount > 0 && allSubtotal > 0) {
        groupDiscount =
          idx === groups.length - 1
            ? remainingDiscount
            : Math.min(
                remainingDiscount,
                Math.round((totalDiscount * groupSubtotal) / allSubtotal),
              );
        remainingDiscount = Math.max(0, remainingDiscount - groupDiscount);
      }

      const groupTotal =
        groups.length === 1
          ? allTotal
          : Math.max(0, groupSubtotal - groupDiscount);

      const orderCode = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const methodLabel =
        validPaymentMethod === "cash"
          ? "[Tiền mặt tại showroom]"
          : validPaymentMethod === "bank_transfer"
            ? "[Chuyển khoản QR]"
            : `[${validPaymentMethod}]`;

      const itemsText = group.items
        .map((it) => `${group.meta.prefix}: ${it.resolvedName} (SL: ${it.qty})`)
        .join(", ");
      const noteSummary = note
        ? `${methodLabel} [${group.meta.label}] ${itemsText} — Ghi chú: ${note}`
        : `${methodLabel} [${group.meta.label}] ${itemsText}`;

      // Lưu ý: nếu cột payment_status trong MySQL dùng ENUM('pending',...) thay vì 'unpaid',
      // hãy đổi 'unpaid' thành giá trị chưa thanh toán tương ứng trong DB.
      const orderResult = await q(
        `INSERT INTO orders (
          order_code,
          customer_id,
          order_type,
          order_status,
          payment_status,
          customer_name,
          customer_phone,
          customer_email,
          delivery_method,
          delivery_address,
          subtotal,
          discount_amount,
          total_amount,
          paid_amount,
          remaining_amount,
          customer_note
        ) VALUES (?, ?, ?, ?, 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          orderCode,
          customer_id,
          group.meta.dbOrderType,
          initialOrderStatus,
          customer_name.trim(),
          customer_phone.trim(),
          customer_email || null,
          validDelivery,
          delivery_address || null,
          groupSubtotal,
          groupDiscount,
          groupTotal,
          groupTotal,
          noteSummary,
        ],
      );
      const orderId = orderResult.insertId;

      for (const item of group.items) {
        await q(
          `INSERT INTO order_items (
            order_id, variant_id, part_id, item_name_snapshot, sku_snapshot,
            unit_price, quantity, line_total, deposit_amount
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0.00)`,
          [
            orderId,
            item.variantId,
            item.partId,
            item.resolvedName,
            item.sku,
            item.unitPrice,
            item.qty,
            item.lineTotal,
          ],
        );

        if (item.partId) {
          await q(
            `UPDATE spare_parts
             SET stock_quantity = GREATEST(0, stock_quantity - ?)
             WHERE part_id = ?`,
            [item.qty, item.partId],
          );
        }
      }

      createdOrders.push({
        order_id: orderId,
        order_code: orderCode,
        category: group.category,
        category_label: group.meta.label,
        total_amount: groupTotal,
        order_status: initialOrderStatus,
        paid_amount: 0,
        remaining_amount: groupTotal,
      });
    }

    await commitTx();

    const firstOrder = createdOrders[0];
    return res.status(201).json({
      message: "Đặt hàng thành công!",
      order_id: firstOrder.order_id,
      order_code: firstOrder.order_code,
      total_amount: allTotal,
      orders: createdOrders,
    });
  } catch (error) {
    await rollbackTx();
    console.error("Lỗi tạo đơn hàng:", error);
    return res.status(500).json({
      message: "Không thể tạo đơn hàng!",
      error: error.message,
    });
  }
});

app.get("/api/orders", async (req, res) => {
  try {
    const { status, type, view } = req.query;
    let sql = `SELECT o.* FROM orders o WHERE 1=1`;
    const params = [];
    if (status) {
      sql += " AND o.order_status = ?";
      params.push(status);
    } else if (view !== "all") {
      // Hiển thị đơn hẹn trả tiền mặt tại showroom (pending) và các đơn đã
      // phát sinh cọc/thanh toán; vẫn ẩn đơn nháp QR bỏ dở (awaiting_payment)
      // và đơn cancelled/refunded. Muốn xem toàn bộ thì gọi ?view=all.
      sql +=
        " AND o.order_status IN ('pending', 'deposit_paid', 'paid', 'processing', 'completed')";
    }
    if (type) {
      sql += " AND o.order_type = ?";
      params.push(type);
    }
    sql += " ORDER BY o.created_at DESC LIMIT 200";
    const orders = await q(sql, params);

    if (!orders.length) {
      return res.json([]);
    }

    const orderIds = orders.map((o) => o.order_id);
    const itemRows = await q(
      `SELECT
         oi.order_item_id,
         oi.order_id,
         oi.variant_id,
         oi.part_id,
         oi.item_name_snapshot,
         oi.sku_snapshot,
         oi.unit_price,
         oi.quantity,
         oi.line_total,
         COALESCE(v.vehicle_type, v_by_name.vehicle_type) AS vehicle_type,
         COALESCE(v.vehicle_name, v_by_name.vehicle_name) AS vehicle_name,
         sp.part_name,
         sp.category AS part_category
       FROM order_items oi
       LEFT JOIN vehicle_variants vv ON oi.variant_id = vv.variant_id
       LEFT JOIN vehicles v ON vv.vehicle_id = v.vehicle_id
       LEFT JOIN spare_parts sp ON oi.part_id = sp.part_id
       LEFT JOIN vehicles v_by_name
         ON oi.variant_id IS NULL
         AND oi.part_id IS NULL
         AND v_by_name.vehicle_name = oi.item_name_snapshot
       WHERE oi.order_id IN (?)
       ORDER BY oi.order_item_id ASC`,
      [orderIds],
    );

    const itemsByOrder = new Map();
    for (const row of itemRows) {
      if (!itemsByOrder.has(row.order_id)) {
        itemsByOrder.set(row.order_id, []);
      }
      itemsByOrder.get(row.order_id).push(row);
    }

    const enrichedOrders = orders.map((order) => {
      const rawItems = itemsByOrder.get(order.order_id) || [];
      const items = rawItems.map((it) => {
        let category = "spare_part";
        if (it.vehicle_type === "motorcycle") category = "motorcycle";
        else if (it.vehicle_type === "car") category = "car";
        else if (it.part_id) category = "spare_part";
        else if (order.order_type === "vehicle") category = "car";

        const meta = CATEGORY_META[category];
        const productName =
          it.vehicle_name ||
          it.part_name ||
          it.item_name_snapshot ||
          "Sản phẩm";

        return {
          order_item_id: it.order_item_id,
          category,
          category_label: meta.label,
          product_prefix: meta.prefix,
          product_name: productName,
          sku: it.sku_snapshot || null,
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
          line_total: Number(it.line_total) || 0,
        };
      });

      const categories = items.length
        ? [...new Set(items.map((it) => it.category))]
        : [order.order_type === "vehicle" ? "car" : "spare_part"];

      const primaryCategory = categories[0];
      const categoryLabels = categories
        .map((c) => CATEGORY_META[c]?.label || "Phụ tùng")
        .join(", ");
      const productSummary = items.length
        ? items
            .map(
              (it) =>
                `${it.product_prefix}: ${it.product_name} (x${it.quantity})`,
            )
            .join(", ")
        : order.customer_note || "—";

      return {
        ...order,
        items,
        product_categories: categories,
        primary_category: primaryCategory,
        category_labels: categoryLabels,
        product_summary: productSummary,
        vehicle_types: categoryLabels,
        vehicle_names: productSummary,
      };
    });

    res.json(enrichedOrders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Thu cọc hoặc thu đủ đơn hàng (chỉ Sales và Admin được thực hiện)
app.put(
  "/api/orders/:id/payment",
  requireRoles(["admin", "sales"]),
  async (req, res) => {
    let txStarted = false;
    try {
      const orderId = req.params.id;
      const { amount, payment_method = "cash" } = req.body;
      const payAmount = Number(amount);

      if (!Number.isFinite(payAmount) || payAmount <= 0) {
        return res
          .status(400)
          .json({ message: "Số tiền thanh toán phải lớn hơn 0!" });
      }

      const validMethod = [
        "cash",
        "bank_transfer",
        "vnpay",
        "momo",
        "other",
      ].includes(payment_method)
        ? payment_method
        : "cash";

      await beginTx();
      txStarted = true;

      const rows = await q(
        `SELECT order_id, order_code, total_amount, paid_amount, remaining_amount, order_status
         FROM orders WHERE order_id = ? LIMIT 1 FOR UPDATE`,
        [orderId],
      );

      if (!rows.length) {
        await rollbackTx();
        txStarted = false;
        return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
      }

      const order = rows[0];
      if (["cancelled", "refunded"].includes(order.order_status)) {
        await rollbackTx();
        txStarted = false;
        return res.status(400).json({
          message: "Không thể thu tiền cho đơn hàng đã hủy hoặc hoàn tiền!",
        });
      }

      const total = Math.max(0, Number(order.total_amount) || 0);
      const currentPaid = Math.max(0, Number(order.paid_amount) || 0);
      const currentRemaining = Math.max(0, total - currentPaid);

      if (currentRemaining <= 0) {
        await rollbackTx();
        txStarted = false;
        return res
          .status(400)
          .json({ message: "Đơn hàng này đã thu đủ tiền!" });
      }

      if (payAmount > currentRemaining) {
        await rollbackTx();
        txStarted = false;
        return res.status(400).json({
          message: `Số tiền thu vượt quá số tiền còn lại (${currentRemaining.toLocaleString("vi-VN")}₫)!`,
        });
      }

      const newPaid = currentPaid + payAmount;
      const newRemaining = Math.max(0, total - newPaid);
      const nextOrderStatus = newRemaining === 0 ? "paid" : "deposit_paid";
      const nextPaymentStatus = newRemaining === 0 ? "paid" : "deposited";
      const paymentType = newRemaining === 0 ? "full" : "deposit";
      const paymentCode = `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      await q(
        `UPDATE orders
         SET paid_amount = ?,
             remaining_amount = ?,
             order_status = CASE
               WHEN order_status = 'completed' THEN 'completed'
               ELSE ?
             END,
             payment_status = ?
         WHERE order_id = ?`,
        [newPaid, newRemaining, nextOrderStatus, nextPaymentStatus, orderId],
      );

      await q(
        `INSERT INTO payments (
          order_id, payment_code, payment_type, payment_method,
          amount, payment_status, paid_at
        ) VALUES (?, ?, ?, ?, ?, 'success', NOW())`,
        [orderId, paymentCode, paymentType, validMethod, payAmount],
      );

      await commitTx();
      txStarted = false;

      return res.json({
        message:
          newRemaining === 0
            ? "Đã thu đủ tiền đơn hàng!"
            : "Đã ghi nhận tiền đặt cọc!",
        order_id: Number(orderId),
        paid_amount: newPaid,
        remaining_amount: newRemaining,
        order_status:
          order.order_status === "completed" ? "completed" : nextOrderStatus,
        payment_status: nextPaymentStatus,
        payment_code: paymentCode,
      });
    } catch (err) {
      if (txStarted) await rollbackTx();
      console.error("Lỗi ghi nhận thanh toán/đặt cọc:", err);
      return res.status(500).json({
        message: "Lỗi máy chủ khi ghi nhận thanh toán!",
        error: err.message,
      });
    }
  },
);

// Kiểm tra đơn hàng đã nhận tiền cọc chưa (Frontend gọi mỗi 2-3 giây)
app.get("/api/orders/:id/payment-status", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const rows = await q(
      `SELECT order_id, order_code, total_amount, paid_amount, remaining_amount, order_status
       FROM orders WHERE order_id = ? LIMIT 1`,
      [req.params.id],
    );
    if (!rows.length) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Webhook tự động gạch nợ khi khách chuyển khoản QR (tương thích SePay / Casso)
app.post("/api/webhooks/payment", async (req, res) => {
  try {
    const expectedSecret = process.env.WEBHOOK_SECRET;
    if (expectedSecret) {
      const authHeader =
        req.headers["authorization"] || req.headers["x-api-key"] || "";
      if (!authHeader.includes(expectedSecret)) {
        return res.status(401).json({ message: "Sai Webhook Secret!" });
      }
    }

    const tx = Array.isArray(req.body?.data) ? req.body.data[0] : req.body;
    if (!tx) {
      return res.status(400).json({ message: "Payload không hợp lệ" });
    }

    if (tx.transferType && tx.transferType !== "in") {
      return res.json({ success: true, ignored: "Bỏ qua giao dịch tiền ra" });
    }

    const rawContent = tx.content || tx.description || "";
    const amount = Number(tx.transferAmount ?? tx.amount) || 0;
    const refCode = String(tx.referenceCode || tx.tid || "").trim();
    const sepayTxId = tx.id != null ? String(tx.id).trim() : "";
    const dedupKey = sepayTxId || refCode;

    if (amount <= 0 || !rawContent) {
      return res.json({
        success: true,
        ignored: "Thiếu nội dung hoặc số tiền",
      });
    }

    if (dedupKey) {
      const dup = await q(
        "SELECT payment_id FROM payments WHERE payment_code LIKE ? LIMIT 1",
        [`QR-${dedupKey}-%`],
      );
      if (dup.length) {
        return res.json({
          success: true,
          ignored: "Giao dịch đã được ghi nhận",
        });
      }
    }

    const normalizedContent = String(rawContent)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");

    const matchedOrders = await q(
      `SELECT order_id, order_code, total_amount, paid_amount, remaining_amount, order_status
       FROM orders
       WHERE order_status NOT IN ('cancelled', 'refunded', 'completed')
         AND ? LIKE CONCAT('%', REPLACE(UPPER(order_code), '-', ''), '%')
       ORDER BY created_at DESC LIMIT 1`,
      [normalizedContent],
    );

    if (!matchedOrders.length) {
      return res.json({
        success: true,
        ignored: "Không tìm thấy mã đơn khớp nội dung",
        content: rawContent,
      });
    }

    const order = matchedOrders[0];
    const total = Math.max(0, Number(order.total_amount) || 0);
    const currentPaid = Math.max(0, Number(order.paid_amount) || 0);
    const newPaid = Math.min(total, currentPaid + amount);
    const newRemaining = Math.max(0, total - newPaid);
    const nextOrderStatus =
      newRemaining === 0 && total > 0 ? "paid" : "deposit_paid";
    const nextPaymentStatus = newRemaining === 0 ? "paid" : "deposited";
    const paymentType = newRemaining === 0 ? "full" : "deposit";
    const paymentCode = `QR-${dedupKey || Date.now()}-${Math.floor(Math.random() * 1000)}`;

    await beginTx();

    await q(
      `UPDATE orders
       SET paid_amount = ?,
           remaining_amount = ?,
           order_status = ?,
           payment_status = ?
       WHERE order_id = ?`,
      [
        newPaid,
        newRemaining,
        nextOrderStatus,
        nextPaymentStatus,
        order.order_id,
      ],
    );

    await q(
      `INSERT INTO payments (
        order_id, payment_code, payment_type, payment_method,
        amount, payment_status, paid_at
      ) VALUES (?, ?, ?, 'bank_transfer', ?, 'success', NOW())`,
      [order.order_id, paymentCode, paymentType, amount],
    );

    await commitTx();

    return res.json({
      success: true,
      order_code: order.order_code,
      paid_amount: newPaid,
      remaining_amount: newRemaining,
      order_status: nextOrderStatus,
    });
  } catch (err) {
    await rollbackTx();
    console.error("Lỗi Webhook thanh toán QR:", err);
    return res.status(500).json({ message: err.message });
  }
});

app.patch("/api/orders/:id/status", async (req, res) => {
  try {
    const { order_status } = req.body;
    const allowed = [
      "pending",
      "deposit_paid",
      "paid",
      "processing",
      "completed",
      "cancelled",
      "refunded",
    ];
    if (!allowed.includes(order_status)) {
      return res
        .status(400)
        .json({ message: "Trạng thái đơn hàng không hợp lệ!" });
    }

    const prevRows = await q(
      "SELECT order_status FROM orders WHERE order_id = ? LIMIT 1",
      [req.params.id],
    );
    if (!prevRows.length) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
    }
    const prevStatus = prevRows[0].order_status;

    await q("UPDATE orders SET order_status = ? WHERE order_id = ?", [
      order_status,
      req.params.id,
    ]);

    if (
      order_status === "cancelled" &&
      prevStatus &&
      prevStatus !== "cancelled"
    ) {
      const partItems = await q(
        "SELECT part_id, quantity FROM order_items WHERE order_id = ? AND part_id IS NOT NULL",
        [req.params.id],
      );
      for (const it of partItems) {
        await q(
          "UPDATE spare_parts SET stock_quantity = stock_quantity + ? WHERE part_id = ?",
          [Number(it.quantity) || 0, it.part_id],
        );
      }
    }

    res.json({ message: "Cập nhật trạng thái đơn hàng thành công" });
  } catch (err) {
    console.error("Lỗi cập nhật trạng thái đơn hàng:", err);
    res.status(500).json({ error: err.message });
  }
});

// Xóa đơn đặt hàng tiền mặt chưa đến thanh toán (chỉ Admin được phép)
app.delete("/api/orders/:id", requireRoles(["admin"]), async (req, res) => {
  let txStarted = false;
  try {
    const orderId = req.params.id;
    await beginTx();
    txStarted = true;

    const rows = await q(
      `SELECT order_id, order_code, order_status, paid_amount, created_at
       FROM orders WHERE order_id = ? LIMIT 1 FOR UPDATE`,
      [orderId],
    );

    if (!rows.length) {
      await rollbackTx();
      txStarted = false;
      return res.status(404).json({ message: "Không tìm thấy đơn hàng!" });
    }

    const order = rows[0];
    const successPayments = await q(
      `SELECT COUNT(*) AS cnt FROM payments
       WHERE order_id = ? AND payment_status = 'success'`,
      [orderId],
    );

    if (
      !["pending", "awaiting_payment"].includes(order.order_status) ||
      Number(order.paid_amount) > 0 ||
      Number(successPayments[0]?.cnt) > 0
    ) {
      await rollbackTx();
      txStarted = false;
      return res.status(400).json({
        message:
          "Chỉ được xóa đơn hàng chưa phát sinh thanh toán (khách chưa đặt cọc/đóng tiền).",
      });
    }

    // Nếu muốn ép chỉ cho xóa đơn quá hạn X ngày (ví dụ 3 ngày), bỏ comment đoạn dưới:
    // const ageMs = Date.now() - new Date(order.created_at).getTime();
    // if (ageMs < 3 * 24 * 60 * 60 * 1000) {
    //   await rollbackTx();
    //   txStarted = false;
    //   return res.status(400).json({ message: "Đơn hàng chưa quá hạn 3 ngày để xóa!" });
    // }

    const partItems = await q(
      "SELECT part_id, quantity FROM order_items WHERE order_id = ? AND part_id IS NOT NULL",
      [orderId],
    );
    for (const it of partItems) {
      await q(
        "UPDATE spare_parts SET stock_quantity = stock_quantity + ? WHERE part_id = ?",
        [Number(it.quantity) || 0, it.part_id],
      );
    }

    await q("DELETE FROM payments WHERE order_id = ?", [orderId]);
    await q("DELETE FROM order_items WHERE order_id = ?", [orderId]);
    await q("DELETE FROM orders WHERE order_id = ?", [orderId]);

    await commitTx();
    txStarted = false;

    return res.json({
      message: `Đã xóa đơn hàng ${order.order_code} thành công!`,
      order_id: Number(orderId),
    });
  } catch (err) {
    if (txStarted) await rollbackTx();
    if (
      err.code === "ER_ROW_IS_REFERENCED_2" ||
      err.code === "ER_ROW_IS_REFERENCED"
    ) {
      return res.status(409).json({
        message:
          "Không thể xóa vì đơn hàng đang được tham chiếu ở bảng khác trong database.",
      });
    }
    console.error("Lỗi xóa đơn hàng đặt cọc:", err);
    return res.status(500).json({
      message: "Lỗi máy chủ khi xóa đơn hàng!",
      error: err.message,
    });
  }
});

app.get("/api/payments", async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT p.*, o.order_code, o.customer_name, o.customer_phone, o.order_type, o.order_status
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

app.patch("/api/payments/:id/status", async (req, res) => {
  try {
    const { payment_status } = req.body;
    const allowed = ["pending", "success", "failed", "refunded"];
    if (!allowed.includes(payment_status)) {
      return res.status(400).json({ message: "Trạng thái không hợp lệ" });
    }
    await q(
      `UPDATE payments
       SET payment_status = ?, paid_at = IF(? = 'success', NOW(), paid_at)
       WHERE payment_id = ?`,
      [payment_status, payment_status, req.params.id],
    );
    res.json({ message: "Cập nhật trạng thái thanh toán thành công" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/revenue", async (req, res) => {
  try {
    const [summaryRows, byTypeRows, byMonthRows, transactions] =
      await Promise.all([
        q(`
          SELECT
            (SELECT COUNT(*) FROM orders
             WHERE order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')) AS total_orders,
            (SELECT COALESCE(SUM(total_amount), 0) FROM orders
             WHERE order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')) AS total_revenue,
            (SELECT COALESCE(SUM(p.amount), 0) FROM payments p
             JOIN orders o ON p.order_id = o.order_id
             WHERE p.payment_status = 'success'
               AND o.order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')) AS confirmed_revenue,
            (SELECT COALESCE(SUM(p.amount), 0) FROM payments p
             JOIN orders o ON p.order_id = o.order_id
             WHERE p.payment_status = 'pending'
               AND o.order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')) AS pending_revenue
        `),
        q(`
          SELECT
            o.order_type,
            COUNT(o.order_id) AS order_count,
            COALESCE(SUM(o.total_amount), 0) AS revenue
          FROM orders o
          WHERE o.order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')
          GROUP BY o.order_type
        `),
        q(`
          SELECT
            DATE_FORMAT(o.created_at, '%Y-%m') AS month,
            COUNT(o.order_id) AS order_count,
            COALESCE(SUM(o.total_amount), 0) AS revenue
          FROM orders o
          WHERE o.order_status NOT IN ('awaiting_payment', 'pending', 'cancelled', 'refunded')
          GROUP BY DATE_FORMAT(o.created_at, '%Y-%m')
          ORDER BY month DESC
          LIMIT 12
        `),
        q(`
          SELECT
            o.order_id,
            o.order_code,
            o.customer_name,
            o.customer_phone,
            o.order_type,
            o.order_status,
            o.total_amount,
            o.customer_note,
            o.created_at,
            p.payment_id,
            p.payment_code,
            p.payment_method,
            p.payment_status,
            p.paid_at
          FROM orders o
          LEFT JOIN payments p ON o.order_id = p.order_id
          WHERE o.order_status NOT IN ('awaiting_payment', 'pending')
          ORDER BY o.created_at DESC
          LIMIT 100
        `),
      ]);

    res.json({
      summary: summaryRows[0] || {
        total_orders: 0,
        total_revenue: 0,
        confirmed_revenue: 0,
        pending_revenue: 0,
      },
      by_type: byTypeRows,
      by_month: byMonthRows,
      transactions,
    });
  } catch (err) {
    console.error("Lỗi lấy báo cáo doanh thu:", err);
    res.status(500).json({ message: "Lỗi lấy doanh thu", error: err.message });
  }
});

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

    const appointmentCode = `NA-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const customerNote = `Dòng xe: ${car}. Ghi chú: ${note || "Không có"}`;

    const result = await q(
      `INSERT INTO appointments (
        appointment_code,
        customer_id,
        service_type_id,
        appointment_type,
        appointment_status,
        appointment_at,
        customer_phone,
        customer_note
      ) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        appointmentCode,
        customer_id,
        serviceRows[0].service_type_id,
        appointmentType,
        `${date} 09:00:00`,
        customer_phone,
        customerNote,
      ],
    );

    return res.status(201).json({
      message: "Đặt lịch thành công!",
      appointment_id: result.insertId,
      appointment_code: appointmentCode,
    });
  } catch (error) {
    console.error("Lỗi tạo lịch hẹn:", error);
    return res.status(500).json({
      message: "Không thể tạo lịch hẹn!",
      error: error.message,
    });
  }
});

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

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err) {
    return res
      .status(400)
      .json({ message: err.message || "Lỗi tải tệp hình ảnh!" });
  }
  next();
});

const publicPath = path.join(__dirname, "public");
app.use(express.static(publicPath));

app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) {
    return next();
  }
  res.sendFile(path.join(publicPath, "index.html"));
});

process.on("uncaughtException", (err) => {
  if (err.code === "ECONNRESET" || err.code === "PROTOCOL_CONNECTION_LOST") {
    console.warn("Mất kết nối tạm thời tới MySQL:", err.code);
    return;
  }
  console.error("Lỗi nghiêm trọng:", err);
  process.exit(1);
});

const AWAITING_PAYMENT_TTL_MINUTES = 30;

async function cleanupStaleAwaitingPaymentOrders() {
  try {
    const staleOrders = await q(
      `SELECT order_id FROM orders
       WHERE order_status = 'awaiting_payment'
         AND created_at < (NOW() - INTERVAL ? MINUTE)`,
      [AWAITING_PAYMENT_TTL_MINUTES],
    );
    if (!staleOrders.length) return;

    const staleIds = staleOrders.map((o) => o.order_id);

    const partItems = await q(
      `SELECT part_id, quantity FROM order_items
       WHERE order_id IN (?) AND part_id IS NOT NULL`,
      [staleIds],
    );
    for (const it of partItems) {
      await q(
        "UPDATE spare_parts SET stock_quantity = stock_quantity + ? WHERE part_id = ?",
        [Number(it.quantity) || 0, it.part_id],
      );
    }

    await q("DELETE FROM order_items WHERE order_id IN (?)", [staleIds]);
    await q("DELETE FROM orders WHERE order_id IN (?)", [staleIds]);

    console.log(
      `Đã dọn ${staleIds.length} đơn nháp QR quá hạn (awaiting_payment).`,
    );
  } catch (err) {
    console.error("Lỗi dọn đơn nháp QR quá hạn:", err.message);
  }
}

setInterval(cleanupStaleAwaitingPaymentOrders, 5 * 60 * 1000);
cleanupStaleAwaitingPaymentOrders();

app.listen(PORT, () => {
  console.log(`Server Backend đang chạy tại http://localhost:${PORT}`);
});
