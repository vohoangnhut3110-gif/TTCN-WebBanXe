import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  Boxes,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LoaderCircle,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Users,
  UserCog,
  Wallet,
} from "lucide-react";
import "./dashboard.css";

const API = import.meta.env.VITE_API_URL || "";
const OVERDUE_DAYS = 3;

const money = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const dateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString("vi-VN");
};

const isOrderOverdue = (order) => {
  if (!order?.created_at) return false;
  const created = new Date(order.created_at).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created >= OVERDUE_DAYS * 24 * 60 * 60 * 1000;
};

const getActorUserId = (user) => {
  if (user?.user_id) return String(user.user_id);
  try {
    const saved = JSON.parse(localStorage.getItem("neuralAutoUser") || "null");
    return saved?.user_id ? String(saved.user_id) : "";
  } catch {
    return "";
  }
};

const orderTypeText = (value) =>
  ({
    vehicle: "Mua xe",
    spare_part: "Phụ tùng",
    service: "Dịch vụ",
  })[value] ||
  value ||
  "—";

const getOrderCategory = (order) => {
  if (order?.primary_category) return order.primary_category;
  if (Array.isArray(order?.product_categories) && order.product_categories[0]) {
    return order.product_categories[0];
  }
  const label = String(order?.vehicle_types || "").toLowerCase();
  if (label.includes("xe máy")) return "motorcycle";
  if (label.includes("ô tô") || label.includes("oto")) return "car";
  return order?.order_type === "vehicle" ? "car" : "spare_part";
};

const orderCategoryLabel = (category) =>
  ({
    motorcycle: "Xe máy",
    car: "Xe ô tô",
    spare_part: "Phụ tùng",
  })[category] || "Phụ tùng";

const orderCategoryBadgeStyle = (category) =>
  ({
    motorcycle: {
      background: "#eff6ff",
      color: "#1d4ed8",
      border: "1px solid #bfdbfe",
    },
    car: {
      background: "#fef2f2",
      color: "#b91c1c",
      border: "1px solid #fecaca",
    },
    spare_part: {
      background: "#fefce8",
      color: "#a16207",
      border: "1px solid #fef08a",
    },
  })[category] || {
    background: "#f4f4f5",
    color: "#3f3f46",
    border: "1px solid #e4e4e7",
  };

const statusText = (value) =>
  ({
    new: "Mới",
    contacting: "Đang liên hệ",
    quoted: "Đã báo giá",
    converted: "Đã chuyển đổi",
    closed: "Đã đóng",
    awaiting_payment: "Chờ thanh toán QR",
    pending: "Chờ xử lý",
    confirmed: "Đã xác nhận",
    in_progress: "Đang thực hiện",
    completed: "Hoàn thành",
    cancelled: "Đã hủy",
    rejected: "Từ chối",
    unpaid: "Chưa thanh toán",
    deposited: "Đã đặt cọc",
    deposit_paid: "Đã đặt cọc",
    paid: "Đã thanh toán đủ",
    processing: "Đang xử lý",
    ready_for_delivery: "Chờ bàn giao",
    refunded: "Đã hoàn tiền",
    success: "Thành công",
    failed: "Thất bại",
  })[value] ||
  value ||
  "—";

const statusClass = (value) =>
  ["completed", "success", "paid", "converted"].includes(value)
    ? "good"
    : ["cancelled", "rejected", "failed", "closed"].includes(value)
      ? "bad"
      : [
            "in_progress",
            "processing",
            "contacting",
            "quoted",
            "deposited",
            "deposit_paid",
          ].includes(value)
        ? "info"
        : "pending";

const getOrderMoney = (order) => {
  const total = Math.max(0, Number(order.total_amount) || 0);
  const paid = Math.max(0, Number(order.paid_amount) || 0);
  const rawRemaining =
    order.remaining_amount !== undefined && order.remaining_amount !== null
      ? Math.max(0, Number(order.remaining_amount) || 0)
      : Math.max(0, total - paid);
  const remaining =
    paid === 0 && rawRemaining === 0 && total > 0 ? total : rawRemaining;

  let payStatus = order.payment_status;
  if (payStatus !== "refunded") {
    if (total > 0 && paid >= total) payStatus = "paid";
    else if (paid > 0) payStatus = "deposited";
    else payStatus = "unpaid";
  }

  return { total, paid, remaining, payStatus };
};

const ROLE_CONFIG = {
  admin: {
    title: "TRUNG TÂM ĐIỀU HÀNH",
    subtitle: "Toàn cảnh hoạt động kinh doanh và vận hành showroom",
    tabs: [
      ["overview", "Tổng quan", LayoutDashboard],
      ["consultations", "Khách hàng & tư vấn", Users],
      ["appointments", "Lịch hẹn dịch vụ", CalendarDays],
      ["orders", "Đơn hàng & đặt cọc", ShoppingCart],
      ["payments", "Lịch sử thanh toán", CreditCard],
      ["revenue", "Báo cáo doanh thu", Activity],
      ["parts", "Kho phụ tùng", Package],
      ["customers", "Khách hàng", Users],
      ["staff", "Nhân sự", UserCog],
    ],
  },
  sales: {
    title: "TRUNG TÂM KINH DOANH",
    subtitle: "Theo dõi khách hàng, tư vấn và cơ hội bán hàng",
    tabs: [
      ["overview", "Tổng quan", LayoutDashboard],
      ["consultations", "Khách cần tư vấn", Users],
      ["appointments", "Lịch lái thử / hẹn", CalendarDays],
      ["orders", "Đơn hàng & đặt cọc", ShoppingCart],
    ],
  },
  technician: {
    title: "TRUNG TÂM KỸ THUẬT",
    subtitle: "Lịch được phân công và tiến độ xử lý dịch vụ",
    tabs: [
      ["overview", "Tổng quan", LayoutDashboard],
      ["appointments", "Lịch công việc", CalendarDays],
    ],
  },
  parts: {
    title: "TRUNG TÂM KHO PHỤ TÙNG",
    subtitle: "Kiểm soát tồn kho, nhập hàng và xuất phụ tùng",
    tabs: [
      ["overview", "Tổng quan kho", LayoutDashboard],
      ["parts", "Danh mục phụ tùng", Package],
    ],
  },
  accountant: {
    title: "TRUNG TÂM KẾ TOÁN",
    subtitle: "Theo dõi dòng tiền, tiền cọc và tình trạng thanh toán",
    tabs: [
      ["overview", "Tổng quan tài chính", LayoutDashboard],
      ["orders", "Đơn hàng & đặt cọc", ShoppingCart],
      ["payments", "Lịch sử thanh toán", CreditCard],
      ["revenue", "Báo cáo doanh thu", Activity],
    ],
  },
};

const ROLE_NAMES = {
  admin: "Quản trị viên",
  sales: "Nhân viên tư vấn",
  technician: "Nhân viên kỹ thuật",
  parts: "Nhân viên phụ tùng",
  accountant: "Nhân viên kế toán",
};

async function api(path, options = {}) {
  const storedUserId = getActorUserId(null);
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(storedUserId ? { "x-user-id": storedUserId } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.message || data.error || `API lỗi ${response.status}`);
  return data;
}

function Metric({ icon: Icon, label, value, detail, tone = "default" }) {
  return (
    <article className={`dash-metric ${tone}`}>
      <div className="dash-metric-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function Empty({ children = "Chưa có dữ liệu." }) {
  return (
    <div className="dash-empty">
      <ClipboardList size={26} />
      <span>{children}</span>
    </div>
  );
}

function DataTable({ columns, rows, empty, renderActions }) {
  if (!rows.length)
    return <Empty>{empty || "Không có dữ liệu phù hợp."}</Empty>;
  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
            {renderActions && <th>Thao tác</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={
                row.id ??
                row.payment_id ??
                row.order_id ??
                row.appointment_id ??
                row.request_id ??
                row.user_id ??
                index
              }
            >
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render ? c.render(row) : (row[c.key] ?? "—")}
                </td>
              ))}
              {renderActions && (
                <td>
                  <div className="dash-row-actions">{renderActions(row)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pill({ value }) {
  return (
    <span className={`dash-pill ${statusClass(value)}`}>
      {statusText(value)}
    </span>
  );
}

export default function Staff({ user }) {
  const role = user?.role === "sale" ? "sales" : user?.role;
  const isAdmin = role === "admin";
  const canCollectPayment = role === "admin" || role === "sales";
  const config = ROLE_CONFIG[role];
  const [tab, setTab] = useState(config?.tabs?.[0]?.[0] || "overview");
  const [data, setData] = useState({
    consultations: [],
    appointments: [],
    orders: [],
    payments: [],
    parts: [],
    customers: [],
    staff: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [orderCategoryFilter, setOrderCategoryFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [depositInput, setDepositInput] = useState("");
  const [paymentMethodInput, setPaymentMethodInput] = useState("cash");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!config) return;
    setLoading(true);
    setError("");
    try {
      const requests = [];
      const add = (key, path) =>
        requests.push(api(path).then((value) => [key, value]));
      if (["admin", "sales"].includes(role))
        add("consultations", "/api/consultations");
      if (["admin", "sales", "technician"].includes(role))
        add("appointments", "/api/appointments");
      if (["admin", "accountant", "sales"].includes(role))
        add("orders", "/api/orders");
      if (["admin", "accountant"].includes(role))
        add("payments", "/api/payments");
      if (["admin", "parts"].includes(role)) add("parts", "/api/parts");
      if (role === "admin") {
        add("customers", "/api/admin/customers");
        add("staff", "/api/admin/staff");
      }
      const results = await Promise.all(requests);
      const next = {
        consultations: [],
        appointments: [],
        orders: [],
        payments: [],
        parts: [],
        customers: [],
        staff: [],
      };
      results.forEach(([key, value]) => {
        next[key] = Array.isArray(value) ? value : [];
      });
      setData(next);
    } catch (err) {
      setError(
        `${err.message}. Hãy kiểm tra backend tại ${API} và kết nối MySQL.`,
      );
    } finally {
      setLoading(false);
    }
  }, [config, role]);

  useEffect(() => {
    load();
  }, [load]);

  const technicians = useMemo(
    () => data.staff.filter((s) => s.role_code === "technician" && s.is_active),
    [data.staff],
  );

  const scopedConsultations = useMemo(() => {
    let rows = data.consultations;
    if (role === "sales" && user?.user_id) {
      rows = rows.filter(
        (r) =>
          !r.assigned_employee_id ||
          Number(r.assigned_employee_id) === Number(user.user_id),
      );
    }
    return rows.filter((r) =>
      `${r.customer_name} ${r.customer_phone} ${r.customer_email} ${r.message}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  }, [data.consultations, role, user, query]);

  const scopedAppointments = useMemo(() => {
    let rows = data.appointments;
    if (role === "technician") {
      rows = rows.filter(
        (r) => Number(r.assigned_employee_id) === Number(user?.user_id),
      );
    } else if (role === "sales") {
      rows = rows.filter(
        (r) =>
          r.appointment_type === "test_ride" ||
          Number(r.assigned_employee_id) === Number(user?.user_id),
      );
    }
    return rows.filter((r) =>
      `${r.customer_name} ${r.customer_phone} ${r.vehicle_name} ${r.service_name} ${r.customer_note}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  }, [data.appointments, role, user, query]);

  const scopedOrders = useMemo(
    () =>
      data.orders.filter((r) => {
        const itemsText = (r.items || [])
          .map((it) => `${it.product_prefix} ${it.product_name}`)
          .join(" ");
        return `${r.order_code} ${r.customer_name} ${r.customer_phone} ${r.category_labels || ""} ${r.product_summary || ""} ${itemsText} ${r.customer_note || ""}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [data.orders, query],
  );

  const orderCategoryCounts = useMemo(() => {
    const counts = {
      all: scopedOrders.length,
      motorcycle: 0,
      car: 0,
      spare_part: 0,
    };
    scopedOrders.forEach((order) => {
      const cat = getOrderCategory(order);
      if (counts[cat] !== undefined) counts[cat] += 1;
    });
    return counts;
  }, [scopedOrders]);

  const filteredOrdersByCategory = useMemo(() => {
    if (orderCategoryFilter === "all") return scopedOrders;
    return scopedOrders.filter(
      (order) => getOrderCategory(order) === orderCategoryFilter,
    );
  }, [scopedOrders, orderCategoryFilter]);

  const filteredCategoryMoney = useMemo(() => {
    return filteredOrdersByCategory
      .filter((o) => !["cancelled", "refunded"].includes(o.order_status))
      .reduce(
        (acc, order) => {
          const { total, paid, remaining } = getOrderMoney(order);
          acc.total += total;
          acc.paid += paid;
          acc.remaining += remaining;
          return acc;
        },
        { total: 0, paid: 0, remaining: 0 },
      );
  }, [filteredOrdersByCategory]);

  const scopedParts = useMemo(
    () =>
      data.parts.filter((r) =>
        `${r.part_name} ${r.sku} ${r.category}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [data.parts, query],
  );

  // Tổng hợp doanh thu thực tế từ đơn hàng (bao gồm cả tiền đặt cọc + tiền thanh toán đủ)
  const validOrders = useMemo(
    () =>
      data.orders.filter(
        (o) =>
          !["cancelled", "refunded", "awaiting_payment"].includes(
            o.order_status,
          ),
      ),
    [data.orders],
  );

  const financialSummary = useMemo(() => {
    let totalOrderValue = 0;
    let actualRevenue = 0;
    let totalReceivable = 0;
    let depositedCount = 0;
    let paidCount = 0;
    let unpaidCount = 0;

    validOrders.forEach((order) => {
      const { total, paid, remaining, payStatus } = getOrderMoney(order);
      totalOrderValue += total;
      actualRevenue += paid;
      totalReceivable += remaining;
      if (payStatus === "paid") paidCount += 1;
      else if (payStatus === "deposited") depositedCount += 1;
      else unpaidCount += 1;
    });

    return {
      totalOrderValue,
      actualRevenue,
      totalReceivable,
      depositedCount,
      paidCount,
      unpaidCount,
    };
  }, [validOrders]);

  const monthlyRevenue = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(
        now.getFullYear(),
        now.getMonth() - (5 - index),
        1,
      );
      const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
      const amount = validOrders.reduce((sum, order) => {
        const orderDate = order.created_at;
        const { paid } = getOrderMoney(order);
        return String(orderDate || "").slice(0, 7) === key ? sum + paid : sum;
      }, 0);
      return {
        key,
        label: `T${monthDate.getMonth() + 1}/${monthDate.getFullYear()}`,
        amount,
      };
    });
  }, [validOrders]);

  const maxRevenue = Math.max(
    1,
    ...monthlyRevenue.map((month) => month.amount),
  );

  const refresh = () => load();

  const updateConsultation = async (row, request_status) => {
    try {
      await api(`/api/consultations/${row.request_id}`, {
        method: "PATCH",
        body: JSON.stringify({
          request_status,
          assigned_employee_id:
            row.assigned_employee_id ||
            (role === "sales" ? user.user_id : undefined),
        }),
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateAppointment = async (
    row,
    appointment_status,
    assigned_employee_id,
  ) => {
    try {
      await api(`/api/appointments/${row.appointment_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          appointment_status: appointment_status ?? row.appointment_status,
          assigned_employee_id:
            assigned_employee_id !== undefined
              ? assigned_employee_id
              : row.assigned_employee_id ||
                (role === "technician" ? user.user_id : undefined),
        }),
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const updatePayment = async (row, payment_status) => {
    try {
      await api(`/api/payments/${row.payment_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ payment_status }),
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const openOrderPaymentModal = (order) => {
    const { remaining } = getOrderMoney(order);
    const defaultDeposit =
      remaining > 0
        ? Math.min(remaining, Math.round(remaining * 0.2) || remaining)
        : 0;
    setDepositInput(String(defaultDeposit));
    setPaymentMethodInput("cash");
    setModal({ type: "order-payment", order });
  };

  const recordOrderPayment = async (
    order,
    amount,
    note = "",
    paymentMethod = "cash",
  ) => {
    if (!canCollectPayment) {
      setError("Chỉ tài khoản Sales hoặc Admin mới được thu tiền đơn hàng!");
      return;
    }

    const actorUserId = getActorUserId(user);
    if (!actorUserId) {
      setError(
        "Phiên đăng nhập thiếu user_id, vui lòng đăng xuất rồi đăng nhập lại!",
      );
      return;
    }

    const { remaining } = getOrderMoney(order);
    const payAmount = Number(amount) || 0;
    if (payAmount <= 0) {
      setError("Số tiền thanh toán phải lớn hơn 0!");
      return;
    }
    if (remaining > 0 && payAmount > remaining) {
      setError(`Số tiền thu vượt quá số tiền còn lại (${money(remaining)})!`);
      return;
    }

    setSaving(true);
    setError("");
    try {
      await api(`/api/orders/${order.order_id}/payment`, {
        method: "PUT",
        headers: { "x-user-id": actorUserId },
        body: JSON.stringify({
          amount: payAmount,
          payment_method: paymentMethod || "cash",
          note: note || undefined,
        }),
      });
      setModal(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteOrder = async (order) => {
    if (!isAdmin) {
      setError("Chỉ tài khoản Admin mới có quyền xóa đơn hàng đặt cọc!");
      return;
    }

    const actorUserId = getActorUserId(user);
    if (!actorUserId) {
      setError(
        "Phiên đăng nhập thiếu user_id, vui lòng đăng xuất rồi đăng nhập lại!",
      );
      return;
    }

    const { paid } = getOrderMoney(order);
    if (
      !["pending", "awaiting_payment"].includes(order.order_status) ||
      paid > 0
    ) {
      setError(
        "Chỉ được xóa đơn hàng chưa phát sinh thanh toán (khách chưa đặt cọc/đóng tiền).",
      );
      return;
    }

    const overdueNote = isOrderOverdue(order)
      ? ` (đã quá hạn > ${OVERDUE_DAYS} ngày)`
      : "";
    if (
      !window.confirm(
        `Xóa vĩnh viễn đơn hàng "${order.order_code}"${overdueNote}? Hành động này không thể hoàn tác.`,
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    try {
      await api(`/api/orders/${order.order_id}`, {
        method: "DELETE",
        headers: { "x-user-id": actorUserId },
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateOrderStatus = async (order, order_status) => {
    try {
      await api(`/api/orders/${order.order_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ order_status }),
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteStaff = async (row) => {
    if (row.user_id === user?.user_id) {
      setError("Bạn không thể tự xóa tài khoản của chính mình!");
      return;
    }
    if (
      !window.confirm(
        `Xóa tài khoản nhân sự "${row.full_name}"? Hành động này không thể hoàn tác.`,
      )
    )
      return;
    try {
      await api(`/api/admin/staff/${row.user_id}`, { method: "DELETE" });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const submitModal = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    setSaving(true);
    try {
      if (modal?.type === "order-payment") {
        await recordOrderPayment(
          modal.order,
          Number(depositInput || values.amount),
          values.note,
          paymentMethodInput,
        );
        return;
      } else if (modal?.type === "new-staff") {
        await api("/api/admin/staff", {
          method: "POST",
          body: JSON.stringify({
            full_name: values.full_name,
            email: values.email,
            phone: values.phone,
            password: values.password,
            role_code: values.role_code,
          }),
        });
      } else if (modal?.type === "reset-pw") {
        await api(`/api/admin/users/${modal.targetUser.user_id}/password`, {
          method: "PATCH",
          body: JSON.stringify({ password: values.password }),
        });
      } else if (modal?.type === "stock") {
        await api(`/api/parts/${modal.part.part_id}/stock`, {
          method: "POST",
          body: JSON.stringify({
            type: values.type,
            quantity: Number(values.quantity),
            note: values.note,
          }),
        });
      } else {
        await api("/api/parts", {
          method: "POST",
          body: JSON.stringify({
            part_name: values.part_name,
            sku: values.sku,
            category: values.category,
            description: values.description,
            price: Number(values.price),
            stock_quantity: Number(values.stock_quantity || 0),
            requires_installation: values.requires_installation === "on",
          }),
        });
      }
      setModal(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!config)
    return (
      <main className="dash-shell">
        <div className="dash-denied">
          <ShieldCheck size={34} />
          <h2>Tài khoản không có quyền truy cập</h2>
          <p>Khu vực này chỉ dành cho nhân viên showroom.</p>
        </div>
      </main>
    );

  const lowStock = data.parts.filter((p) => Number(p.stock_quantity) <= 10);
  const pendingConsult = data.consultations.filter((r) =>
    ["new", "contacting"].includes(r.request_status),
  );
  const pendingAppointments = scopedAppointments.filter((r) =>
    ["pending", "confirmed", "in_progress"].includes(r.appointment_status),
  );
  const pendingPayments = data.payments.filter(
    (p) => p.payment_status === "pending",
  );

  const myName = user?.name || "Nhân viên";

  const renderTechnicianSelect = (r) => (
    <select
      value={r.assigned_employee_id || ""}
      onChange={(e) => {
        const techId = e.target.value ? Number(e.target.value) : null;
        if (!techId) return;
        const nextStatus =
          r.appointment_status === "pending"
            ? "confirmed"
            : r.appointment_status;
        updateAppointment(r, nextStatus, techId);
      }}
      style={{
        padding: "6px 10px",
        borderRadius: "8px",
        border: "1px solid #d4d4d8",
        background: "#fff",
        fontSize: "13px",
      }}
    >
      <option value="">-- Chọn KTV --</option>
      {technicians.map((t) => (
        <option key={t.user_id} value={t.user_id}>
          {t.full_name}
        </option>
      ))}
    </select>
  );

  const orderColumns = [
    { key: "order_code", label: "Mã đơn" },
    {
      key: "customer_name",
      label: "Khách hàng",
      render: (r) => (
        <div>
          <strong>{r.customer_name}</strong>
          <div style={{ fontSize: "12px", color: "#71717a" }}>
            {r.customer_phone}
          </div>
        </div>
      ),
    },
    {
      key: "primary_category",
      label: "Phân loại",
      render: (r) => {
        const cat = getOrderCategory(r);
        return (
          <span
            style={{
              ...orderCategoryBadgeStyle(cat),
              display: "inline-block",
              padding: "4px 10px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            {r.category_labels || orderCategoryLabel(cat)}
          </span>
        );
      },
    },
    {
      key: "product_summary",
      label: "Sản phẩm đặt mua",
      render: (r) => {
        if (Array.isArray(r.items) && r.items.length > 0) {
          return (
            <div style={{ display: "grid", gap: "4px", minWidth: "200px" }}>
              {r.items.map((it, idx) => (
                <div
                  key={it.order_item_id || idx}
                  style={{ fontSize: "13px", lineHeight: 1.4 }}
                >
                  <span style={{ color: "#71717a", fontWeight: 500 }}>
                    {it.product_prefix}:{" "}
                  </span>
                  <strong>{it.product_name}</strong>
                  <span style={{ color: "#52525b", fontSize: "12px" }}>
                    {" "}
                    (SL: {it.quantity})
                  </span>
                </div>
              ))}
            </div>
          );
        }
        return <strong>{r.product_summary || r.customer_note || "—"}</strong>;
      },
    },
    {
      key: "total_amount",
      label: "Tổng tiền",
      render: (r) => <strong>{money(getOrderMoney(r).total)}</strong>,
    },
    {
      key: "paid_amount",
      label: "Đã cọc / Đã thu",
      render: (r) => {
        const { paid } = getOrderMoney(r);
        return (
          <strong style={{ color: paid > 0 ? "#16a34a" : "#71717a" }}>
            {money(paid)}
          </strong>
        );
      },
    },
    {
      key: "remaining_amount",
      label: "Còn lại",
      render: (r) => {
        const { remaining } = getOrderMoney(r);
        return (
          <strong style={{ color: remaining > 0 ? "#dc2626" : "#16a34a" }}>
            {money(remaining)}
          </strong>
        );
      },
    },
    {
      key: "payment_status",
      label: "Thanh toán",
      render: (r) => <Pill value={getOrderMoney(r).payStatus} />,
    },
    {
      key: "order_status",
      label: "Trạng thái đơn",
      render: (r) => <Pill value={r.order_status} />,
    },
    {
      key: "created_at",
      label: "Ngày tạo",
      render: (r) => {
        const { paid } = getOrderMoney(r);
        const showOverdue =
          ["pending", "awaiting_payment"].includes(r.order_status) &&
          paid === 0 &&
          isOrderOverdue(r);
        return (
          <div>
            <span>{dateTime(r.created_at)}</span>
            {showOverdue && (
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#dc2626",
                  marginTop: "2px",
                }}
              >
                Quá hạn &gt; {OVERDUE_DAYS} ngày
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const renderOrderActions = (r) => {
    if (["cancelled", "refunded"].includes(r.order_status)) return null;
    const { total, paid, remaining } = getOrderMoney(r);
    const isUnpaidOrder =
      ["pending", "awaiting_payment"].includes(r.order_status) && paid === 0;
    const overdue = isUnpaidOrder && isOrderOverdue(r);

    return (
      <>
        {canCollectPayment && remaining > 0 && (
          <>
            <button
              className="dash-action"
              disabled={saving}
              onClick={() => openOrderPaymentModal(r)}
            >
              Thu cọc
            </button>
            <button
              className="dash-action success"
              disabled={saving}
              onClick={() =>
                recordOrderPayment(r, remaining, "Thanh toán đủ 100%", "cash")
              }
            >
              Thu đủ
            </button>
          </>
        )}
        {r.order_status !== "completed" && total > 0 && remaining === 0 && (
          <button
            className="dash-action success"
            disabled={saving}
            onClick={() => updateOrderStatus(r, "completed")}
          >
            Hoàn tất
          </button>
        )}
        {isAdmin && isUnpaidOrder && (
          <button
            className="dash-action danger"
            disabled={saving}
            style={{ color: "#dc2626", borderColor: "#fca5a5" }}
            title={
              overdue
                ? `Đơn hàng đã quá hạn hơn ${OVERDUE_DAYS} ngày`
                : "Xóa đơn chưa thanh toán"
            }
            onClick={() => deleteOrder(r)}
          >
            {overdue ? "Xóa đơn (Quá hạn)" : "Xóa đơn"}
          </button>
        )}
      </>
    );
  };

  return (
    <main className="dash-shell">
      <div className="dash-topline">
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              fontWeight: 600,
              color: "#111827",
              marginBottom: "10px",
              paddingBottom: "4px",
              borderBottom: "2px solid #dc2626",
            }}
          >
            {{
              admin: "Quản trị hệ thống",
              technician: "Lịch làm việc",
              sales: "Khu vực bán hàng",
              parts: "Quản lý phụ tùng",
              accountant: "Quản lý kế toán",
            }[role] || ROLE_NAMES[role]}
          </div>
          <div className="dash-eyebrow">
            <span /> {config.title}
          </div>
          <h1>
            Xin chào, <em>{myName.split(" ").slice(-1)[0]}.</em>
          </h1>
          <p>{config.subtitle}</p>
        </div>
        <div className="dash-top-actions">
          <span className="dash-role">{ROLE_NAMES[role]}</span>
          <button className="dash-refresh" onClick={refresh} disabled={loading}>
            <RefreshCw size={15} /> Làm mới
          </button>
        </div>
      </div>

      <nav className="dash-nav">
        {config.tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              setQuery("");
            }}
          >
            <Icon size={16} />
            <span>{label}</span>
            <ChevronRight size={14} />
          </button>
        ))}
      </nav>

      {error && (
        <div className="dash-error">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button onClick={() => setError("")}>Đóng</button>
        </div>
      )}

      {loading ? (
        <div className="dash-loading">
          <LoaderCircle className="spin" size={25} /> Đang tải dữ liệu từ máy
          chủ...
        </div>
      ) : (
        <>
          {tab === "overview" && (
            <>
              <div className="dash-section-heading">
                <div>
                  <span className="dash-eyebrow">OVERVIEW</span>
                  <h2>
                    {role === "parts"
                      ? "Tình hình kho phụ tùng"
                      : role === "accountant"
                        ? "Tình hình tài chính"
                        : "Tổng quan hoạt động"}
                  </h2>
                </div>
                <span className="dash-live">
                  <i /> Dữ liệu từ MySQL API
                </span>
              </div>

              {role === "admin" && (
                <div className="dash-metrics">
                  <Metric
                    icon={Wallet}
                    label="DOANH THU THỰC THU"
                    value={money(financialSummary.actualRevenue)}
                    detail={`${financialSummary.depositedCount} đơn đặt cọc · ${financialSummary.paidCount} đơn trả đủ`}
                    tone="green"
                  />
                  <Metric
                    icon={Banknote}
                    label="CÔNG NỢ CÒN LẠI"
                    value={money(financialSummary.totalReceivable)}
                    detail={`Tổng đơn: ${money(financialSummary.totalOrderValue)}`}
                    tone={
                      financialSummary.totalReceivable > 0
                        ? "warning"
                        : "default"
                    }
                  />
                  <Metric
                    icon={Users}
                    label="KHÁCH HÀNG"
                    value={data.customers.length}
                    detail={`${data.staff.length} tài khoản nhân viên`}
                  />
                  <Metric
                    icon={CalendarDays}
                    label="LỊCH HẸN ĐANG XỬ LÝ"
                    value={pendingAppointments.length}
                    detail={`${data.appointments.length} lịch trong hệ thống`}
                  />
                </div>
              )}

              {role === "sales" && (
                <div className="dash-metrics">
                  <Metric
                    icon={Users}
                    label="KHÁCH CẦN THEO DÕI"
                    value={pendingConsult.length}
                    detail={`${scopedConsultations.length} yêu cầu được hiển thị`}
                  />
                  <Metric
                    icon={CheckCircle2}
                    label="ĐÃ CHUYỂN ĐỔI"
                    value={
                      scopedConsultations.filter(
                        (r) => r.request_status === "converted",
                      ).length
                    }
                    detail="Yêu cầu đã thành cơ hội bán hàng"
                    tone="green"
                  />
                  <Metric
                    icon={CalendarDays}
                    label="LỊCH HẸN"
                    value={scopedAppointments.length}
                    detail="Lái thử và lịch được phân công"
                  />
                </div>
              )}

              {role === "technician" && (
                <div className="dash-metrics">
                  <Metric
                    icon={CalendarDays}
                    label="LỊCH ĐƯỢC GIAO"
                    value={scopedAppointments.length}
                    detail="Chỉ hiển thị lịch gán cho tài khoản này"
                  />
                  <Metric
                    icon={Activity}
                    label="ĐANG THỰC HIỆN"
                    value={
                      scopedAppointments.filter(
                        (r) => r.appointment_status === "in_progress",
                      ).length
                    }
                    detail="Công việc đang xử lý"
                    tone="info"
                  />
                  <Metric
                    icon={CheckCircle2}
                    label="ĐÃ HOÀN THÀNH"
                    value={
                      scopedAppointments.filter(
                        (r) => r.appointment_status === "completed",
                      ).length
                    }
                    detail="Lịch đã hoàn tất"
                    tone="green"
                  />
                  <Metric
                    icon={ClockIcon}
                    label="CHỜ XỬ LÝ"
                    value={pendingAppointments.length}
                    detail="Lịch cần cập nhật"
                  />
                </div>
              )}

              {role === "parts" && (
                <div className="dash-metrics">
                  <Metric
                    icon={Package}
                    label="MÃ PHỤ TÙNG"
                    value={data.parts.length}
                    detail="Danh mục đang hoạt động"
                  />
                  <Metric
                    icon={AlertTriangle}
                    label="TỒN KHO THẤP"
                    value={lowStock.length}
                    detail="Ngưỡng cảnh báo mặc định ≤ 10"
                    tone={lowStock.length ? "warning" : "green"}
                  />
                  <Metric
                    icon={Boxes}
                    label="TỔNG SỐ LƯỢNG TỒN"
                    value={data.parts.reduce(
                      (s, p) => s + Number(p.stock_quantity || 0),
                      0,
                    )}
                    detail="Tổng số lượng các mã phụ tùng"
                  />
                  <Metric
                    icon={Banknote}
                    label="GIÁ TRỊ TỒN KHO"
                    value={money(
                      data.parts.reduce(
                        (s, p) =>
                          s +
                          Number(p.stock_quantity || 0) * Number(p.price || 0),
                        0,
                      ),
                    )}
                    detail="Tạm tính theo giá bán"
                  />
                </div>
              )}

              {role === "accountant" && (
                <div className="dash-metrics">
                  <Metric
                    icon={Banknote}
                    label="DOANH THU ĐÃ THU (CỌC + ĐỦ)"
                    value={money(financialSummary.actualRevenue)}
                    detail={`${financialSummary.depositedCount} đơn cọc · ${financialSummary.paidCount} đơn trả đủ`}
                    tone="green"
                  />
                  <Metric
                    icon={Wallet}
                    label="KHÁCH CÒN NỢ"
                    value={money(financialSummary.totalReceivable)}
                    detail={`Tổng đơn hàng: ${money(financialSummary.totalOrderValue)}`}
                    tone="warning"
                  />
                  <Metric
                    icon={ShoppingCart}
                    label="ĐƠN CHƯA THANH TOÁN"
                    value={financialSummary.unpaidCount}
                    detail={`${validOrders.length} đơn đang hoạt động`}
                  />
                  <Metric
                    icon={CreditCard}
                    label="GIAO DỊCH CHỜ DUYỆT"
                    value={pendingPayments.length}
                    detail={`Tổng ${data.payments.length} giao dịch`}
                  />
                </div>
              )}

              <div className="dash-overview-grid">
                {role === "admin" && (
                  <>
                    <section className="dash-panel">
                      <h3>Đơn hàng & đặt cọc gần đây</h3>
                      <DataTable
                        columns={[
                          { key: "order_code", label: "Mã đơn" },
                          { key: "customer_name", label: "Khách hàng" },
                          {
                            key: "paid_amount",
                            label: "Đã cọc / Thu",
                            render: (r) => (
                              <strong style={{ color: "#16a34a" }}>
                                {money(getOrderMoney(r).paid)}
                              </strong>
                            ),
                          },
                          {
                            key: "remaining_amount",
                            label: "Còn lại",
                            render: (r) => (
                              <strong
                                style={{
                                  color:
                                    getOrderMoney(r).remaining > 0
                                      ? "#dc2626"
                                      : "#16a34a",
                                }}
                              >
                                {money(getOrderMoney(r).remaining)}
                              </strong>
                            ),
                          },
                          {
                            key: "payment_status",
                            label: "Thanh toán",
                            render: (r) => (
                              <Pill value={getOrderMoney(r).payStatus} />
                            ),
                          },
                        ]}
                        rows={data.orders.slice(0, 5)}
                        renderActions={renderOrderActions}
                        empty="Chưa có đơn hàng."
                      />
                    </section>
                    <section className="dash-panel">
                      <h3>Lịch hẹn gần đây</h3>
                      <DataTable
                        columns={[
                          { key: "customer_name", label: "Khách hàng" },
                          {
                            key: "vehicle_name",
                            label: "Xe",
                            render: (r) =>
                              r.vehicle_name || r.customer_note || "—",
                          },
                          {
                            key: "appointment_at",
                            label: "Thời gian",
                            render: (r) => dateTime(r.appointment_at),
                          },
                          {
                            key: "assigned_employee_id",
                            label: "Kỹ thuật viên",
                            render: renderTechnicianSelect,
                          },
                          {
                            key: "appointment_status",
                            label: "Trạng thái",
                            render: (r) => (
                              <Pill value={r.appointment_status} />
                            ),
                          },
                        ]}
                        rows={data.appointments.slice(0, 5)}
                        empty="Chưa có lịch hẹn."
                      />
                    </section>
                  </>
                )}

                {role === "sales" && (
                  <section className="dash-panel full">
                    <h3>Khách hàng cần liên hệ</h3>
                    <DataTable
                      columns={[
                        { key: "customer_name", label: "Khách hàng" },
                        { key: "customer_phone", label: "Điện thoại" },
                        { key: "request_type", label: "Nhu cầu" },
                        {
                          key: "created_at",
                          label: "Ngày gửi",
                          render: (r) => dateTime(r.created_at),
                        },
                        {
                          key: "request_status",
                          label: "Trạng thái",
                          render: (r) => <Pill value={r.request_status} />,
                        },
                      ]}
                      rows={scopedConsultations.slice(0, 8)}
                      renderActions={(r) => (
                        <button
                          className="dash-action"
                          onClick={() => updateConsultation(r, "contacting")}
                        >
                          Đang liên hệ
                        </button>
                      )}
                    />
                  </section>
                )}

                {role === "technician" && (
                  <section className="dash-panel full">
                    <h3>Lịch công việc sắp tới</h3>
                    <DataTable
                      columns={[
                        {
                          key: "appointment_at",
                          label: "Thời gian",
                          render: (r) => dateTime(r.appointment_at),
                        },
                        { key: "customer_name", label: "Khách hàng" },
                        {
                          key: "vehicle_name",
                          label: "Xe / Ghi chú",
                          render: (r) =>
                            r.vehicle_name || r.customer_note || "—",
                        },
                        { key: "service_name", label: "Dịch vụ" },
                        {
                          key: "appointment_status",
                          label: "Trạng thái",
                          render: (r) => <Pill value={r.appointment_status} />,
                        },
                      ]}
                      rows={scopedAppointments.slice(0, 8)}
                      renderActions={(r) =>
                        r.appointment_status === "pending" ||
                        r.appointment_status === "confirmed" ? (
                          <button
                            className="dash-action"
                            onClick={() => updateAppointment(r, "in_progress")}
                          >
                            Bắt đầu
                          </button>
                        ) : r.appointment_status === "in_progress" ? (
                          <button
                            className="dash-action success"
                            onClick={() => updateAppointment(r, "completed")}
                          >
                            Hoàn thành
                          </button>
                        ) : null
                      }
                    />
                  </section>
                )}

                {role === "parts" && (
                  <section className="dash-panel full">
                    <h3>Cảnh báo cần nhập hàng</h3>
                    <DataTable
                      columns={[
                        { key: "part_name", label: "Phụ tùng" },
                        { key: "sku", label: "SKU" },
                        { key: "category", label: "Danh mục" },
                        { key: "stock_quantity", label: "Tồn kho" },
                        {
                          key: "price",
                          label: "Đơn giá",
                          render: (r) => money(r.price),
                        },
                      ]}
                      rows={lowStock}
                      empty="Không có phụ tùng tồn thấp."
                    />
                  </section>
                )}

                {role === "accountant" && (
                  <section className="dash-panel full">
                    <h3>Đơn hàng cần thu cọc / thanh toán</h3>
                    <DataTable
                      columns={orderColumns}
                      rows={validOrders
                        .filter((o) => getOrderMoney(o).remaining > 0)
                        .slice(0, 8)}
                      renderActions={renderOrderActions}
                      empty="Tất cả đơn hàng đã thanh toán đủ."
                    />
                  </section>
                )}
              </div>
            </>
          )}

          {tab !== "overview" && (
            <div className="dash-section-heading">
              <div>
                <span className="dash-eyebrow">WORKSPACE</span>
                <h2>{config.tabs.find((t) => t[0] === tab)?.[1]}</h2>
              </div>
              <div className="dash-tools">
                <div className="dash-search">
                  <Search size={16} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm kiếm dữ liệu..."
                  />
                </div>
                {tab === "parts" && ["parts", "admin"].includes(role) && (
                  <button
                    className="dash-primary"
                    onClick={() => setModal({ type: "new" })}
                  >
                    + Thêm phụ tùng
                  </button>
                )}
                {tab === "staff" && role === "admin" && (
                  <button
                    className="dash-primary"
                    onClick={() => setModal({ type: "new-staff" })}
                  >
                    + Tạo tài khoản nhân viên
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === "consultations" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "request_id", label: "Mã" },
                  { key: "customer_name", label: "Khách hàng" },
                  { key: "customer_phone", label: "Điện thoại" },
                  { key: "customer_email", label: "Email" },
                  { key: "request_type", label: "Nhu cầu" },
                  { key: "message", label: "Nội dung" },
                  {
                    key: "created_at",
                    label: "Ngày gửi",
                    render: (r) => dateTime(r.created_at),
                  },
                  {
                    key: "request_status",
                    label: "Trạng thái",
                    render: (r) => <Pill value={r.request_status} />,
                  },
                ]}
                rows={scopedConsultations}
                renderActions={(r) => (
                  <>
                    {r.request_status === "new" && (
                      <button
                        className="dash-action"
                        onClick={() => updateConsultation(r, "contacting")}
                      >
                        Nhận tư vấn
                      </button>
                    )}
                    {r.request_status === "contacting" && (
                      <button
                        className="dash-action"
                        onClick={() => updateConsultation(r, "quoted")}
                      >
                        Đã báo giá
                      </button>
                    )}
                    {r.request_status === "quoted" && (
                      <button
                        className="dash-action success"
                        onClick={() => updateConsultation(r, "converted")}
                      >
                        Chốt khách
                      </button>
                    )}
                    {role === "admin" && (
                      <button
                        className="dash-action muted"
                        onClick={() => updateConsultation(r, "closed")}
                      >
                        Đóng
                      </button>
                    )}
                  </>
                )}
              />
            </section>
          )}

          {tab === "appointments" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "appointment_code", label: "Mã lịch" },
                  { key: "customer_name", label: "Khách hàng" },
                  { key: "customer_phone", label: "Điện thoại" },
                  {
                    key: "vehicle_name",
                    label: "Xe / Ghi chú",
                    render: (r) => r.vehicle_name || r.customer_note || "—",
                  },
                  { key: "appointment_type", label: "Loại lịch" },
                  { key: "service_name", label: "Dịch vụ" },
                  {
                    key: "appointment_at",
                    label: "Thời gian",
                    render: (r) => dateTime(r.appointment_at),
                  },
                  ...(role === "admin"
                    ? [
                        {
                          key: "assigned_employee_id",
                          label: "Kỹ thuật viên",
                          render: renderTechnicianSelect,
                        },
                      ]
                    : []),
                  {
                    key: "appointment_status",
                    label: "Trạng thái",
                    render: (r) => <Pill value={r.appointment_status} />,
                  },
                ]}
                rows={scopedAppointments}
                renderActions={(r) => (
                  <>
                    {role === "admin" && r.appointment_status === "pending" && (
                      <button
                        className="dash-action"
                        onClick={() => updateAppointment(r, "confirmed")}
                      >
                        Xác nhận
                      </button>
                    )}
                    {role === "technician" &&
                      ["pending", "confirmed"].includes(
                        r.appointment_status,
                      ) && (
                        <button
                          className="dash-action"
                          onClick={() => updateAppointment(r, "in_progress")}
                        >
                          Bắt đầu
                        </button>
                      )}
                    {role === "technician" &&
                      r.appointment_status === "in_progress" && (
                        <button
                          className="dash-action success"
                          onClick={() => updateAppointment(r, "completed")}
                        >
                          Hoàn thành
                        </button>
                      )}
                  </>
                )}
              />
            </section>
          )}

          {tab === "orders" && (
            <section className="dash-panel">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "16px",
                  paddingBottom: "14px",
                  borderBottom: "1px solid #e4e4e7",
                }}
              >
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {[
                    ["all", "Tất cả đơn"],
                    ["motorcycle", "Xe máy"],
                    ["car", "Xe ô tô"],
                    ["spare_part", "Phụ tùng"],
                  ].map(([key, label]) => {
                    const active = orderCategoryFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setOrderCategoryFilter(key)}
                        style={{
                          padding: "8px 14px",
                          borderRadius: "10px",
                          border: active
                            ? "1px solid #18181b"
                            : "1px solid #e4e4e7",
                          background: active ? "#18181b" : "#fff",
                          color: active ? "#fff" : "#3f3f46",
                          fontWeight: 600,
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        {label} ({orderCategoryCounts[key] || 0})
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "16px",
                    flexWrap: "wrap",
                    fontSize: "13px",
                  }}
                >
                  <span>
                    Tổng giá trị: <b>{money(filteredCategoryMoney.total)}</b>
                  </span>
                  <span>
                    Đã cọc / thu:{" "}
                    <b style={{ color: "#16a34a" }}>
                      {money(filteredCategoryMoney.paid)}
                    </b>
                  </span>
                  <span>
                    Còn lại:{" "}
                    <b style={{ color: "#dc2626" }}>
                      {money(filteredCategoryMoney.remaining)}
                    </b>
                  </span>
                </div>
              </div>

              <DataTable
                columns={orderColumns}
                rows={filteredOrdersByCategory}
                renderActions={renderOrderActions}
                empty="Chưa có đơn hàng nào trong nhóm này."
              />
            </section>
          )}

          {tab === "payments" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "payment_code", label: "Mã giao dịch" },
                  { key: "order_code", label: "Mã đơn" },
                  { key: "customer_name", label: "Khách hàng" },
                  {
                    key: "amount",
                    label: "Số tiền thu",
                    render: (r) => (
                      <strong style={{ color: "#16a34a" }}>
                        {money(r.amount ?? r.payment_amount)}
                      </strong>
                    ),
                  },
                  {
                    key: "order_payment_status",
                    label: "Tình trạng đơn",
                    render: (r) =>
                      r.order_payment_status ? (
                        <Pill value={r.order_payment_status} />
                      ) : (
                        "—"
                      ),
                  },
                  {
                    key: "payment_status",
                    label: "Trạng thái GD",
                    render: (r) => <Pill value={r.payment_status} />,
                  },
                  {
                    key: "created_at",
                    label: "Ngày tạo",
                    render: (r) => dateTime(r.created_at),
                  },
                ]}
                rows={data.payments.filter((r) =>
                  `${r.payment_code} ${r.order_code} ${r.customer_name}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )}
                renderActions={(r) =>
                  r.payment_status === "pending" && (
                    <button
                      className="dash-action success"
                      onClick={() => updatePayment(r, "success")}
                    >
                      Xác nhận thu
                    </button>
                  )
                }
              />
            </section>
          )}

          {tab === "parts" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "part_name", label: "Tên phụ tùng" },
                  { key: "sku", label: "SKU" },
                  { key: "category", label: "Danh mục" },
                  {
                    key: "price",
                    label: "Giá bán",
                    render: (r) => money(r.price),
                  },
                  {
                    key: "stock_quantity",
                    label: "Tồn kho",
                    render: (r) => (
                      <strong
                        className={
                          Number(r.stock_quantity) <= 10 ? "stock-low" : ""
                        }
                      >
                        {r.stock_quantity}
                      </strong>
                    ),
                  },
                  {
                    key: "requires_installation",
                    label: "Lắp đặt",
                    render: (r) => (r.requires_installation ? "Có" : "Không"),
                  },
                ]}
                rows={scopedParts}
                renderActions={(r) => (
                  <>
                    <button
                      className="dash-action"
                      onClick={() =>
                        setModal({ type: "stock", part: r, mode: "in" })
                      }
                    >
                      <ArrowDownToLine size={13} /> Nhập
                    </button>
                    <button
                      className="dash-action"
                      onClick={() =>
                        setModal({ type: "stock", part: r, mode: "out" })
                      }
                    >
                      <ArrowUpFromLine size={13} /> Xuất
                    </button>
                  </>
                )}
              />
            </section>
          )}

          {tab === "revenue" && (
            <>
              <div className="dash-metrics" style={{ marginBottom: "20px" }}>
                <Metric
                  icon={Wallet}
                  label="DOANH THU THỰC NHẬN (CỌC + TRẢ ĐỦ)"
                  value={money(financialSummary.actualRevenue)}
                  detail={`${financialSummary.depositedCount} đơn đặt cọc · ${financialSummary.paidCount} đơn thanh toán đủ`}
                  tone="green"
                />
                <Metric
                  icon={Banknote}
                  label="TỔNG TIỀN CÒN LẠI PHẢI THU"
                  value={money(financialSummary.totalReceivable)}
                  detail="Phần chênh lệch khách chưa thanh toán nốt"
                  tone={
                    financialSummary.totalReceivable > 0 ? "warning" : "default"
                  }
                />
                <Metric
                  icon={ShoppingCart}
                  label="TỔNG GIÁ TRỊ ĐƠN HÀNG"
                  value={money(financialSummary.totalOrderValue)}
                  detail={`${validOrders.length} đơn hàng hợp lệ`}
                />
              </div>

              <section className="dash-panel" style={{ marginBottom: "20px" }}>
                <div className="dash-revenue-head">
                  <div>
                    <h3>Biểu đồ doanh thu thực thu 6 tháng gần nhất</h3>
                    <p>
                      Bao gồm toàn bộ tiền khách đã đặt cọc và tiền đã thanh
                      toán đủ.
                    </p>
                  </div>
                  <strong>{money(financialSummary.actualRevenue)}</strong>
                </div>
                <div className="dash-revenue-bars">
                  {monthlyRevenue.map((month) => (
                    <div className="dash-revenue-col" key={month.key}>
                      <strong>
                        {month.amount ? money(month.amount) : "—"}
                      </strong>
                      <div className="dash-revenue-track">
                        <i
                          style={{
                            height: `${Math.max(month.amount ? 5 : 0, (month.amount / maxRevenue) * 100)}%`,
                          }}
                        />
                      </div>
                      <span>{month.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="dash-panel">
                <h3 style={{ marginBottom: "14px" }}>
                  Chi tiết doanh thu & công nợ theo đơn hàng
                </h3>
                <DataTable
                  columns={orderColumns}
                  rows={scopedOrders.filter(
                    (o) =>
                      !["cancelled", "refunded", "awaiting_payment"].includes(
                        o.order_status,
                      ),
                  )}
                  renderActions={renderOrderActions}
                  empty="Chưa có dữ liệu doanh thu đơn hàng."
                />
              </section>
            </>
          )}

          {tab === "customers" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "user_id", label: "ID" },
                  { key: "full_name", label: "Họ tên" },
                  { key: "email", label: "Email" },
                  { key: "phone", label: "Số điện thoại" },
                  {
                    key: "plain_password",
                    label: "Mật khẩu",
                    render: (r) => (
                      <code style={{ fontWeight: 600 }}>
                        {r.plain_password || "•••••••• (cũ)"}
                      </code>
                    ),
                  },
                  {
                    key: "created_at",
                    label: "Ngày tạo",
                    render: (r) => dateTime(r.created_at),
                  },
                ]}
                rows={data.customers.filter((r) =>
                  `${r.full_name} ${r.email} ${r.phone}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )}
                renderActions={(r) => (
                  <button
                    className="dash-action"
                    onClick={() =>
                      setModal({ type: "reset-pw", targetUser: r })
                    }
                  >
                    Đặt lại MK
                  </button>
                )}
              />
            </section>
          )}

          {tab === "staff" && (
            <section className="dash-panel">
              <DataTable
                columns={[
                  { key: "user_id", label: "ID" },
                  { key: "full_name", label: "Họ tên" },
                  { key: "email", label: "Email" },
                  { key: "phone", label: "Điện thoại" },
                  {
                    key: "plain_password",
                    label: "Mật khẩu",
                    render: (r) => (
                      <code style={{ fontWeight: 600 }}>
                        {r.plain_password || "•••••••• (cũ)"}
                      </code>
                    ),
                  },
                  { key: "role_name", label: "Vai trò" },
                ]}
                rows={data.staff.filter((r) =>
                  `${r.full_name} ${r.email} ${r.role_name}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )}
                renderActions={(r) => (
                  <>
                    <button
                      className="dash-action"
                      onClick={() =>
                        setModal({ type: "reset-pw", targetUser: r })
                      }
                    >
                      Đặt lại MK
                    </button>
                    {r.user_id !== user?.user_id && (
                      <button
                        className="dash-action danger"
                        style={{ color: "#dc2626", borderColor: "#fca5a5" }}
                        onClick={() => deleteStaff(r)}
                      >
                        Xóa
                      </button>
                    )}
                  </>
                )}
              />
            </section>
          )}
        </>
      )}

      {modal && (
        <div
          className="dash-modal-backdrop"
          onClick={() => !saving && setModal(null)}
        >
          <form
            className="dash-modal"
            onSubmit={submitModal}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="dash-modal-close"
              onClick={() => setModal(null)}
            >
              ×
            </button>
            <span className="dash-eyebrow">
              {modal.type === "order-payment"
                ? "PAYMENT & DEPOSIT"
                : modal.type === "new-staff" || modal.type === "reset-pw"
                  ? "ACCOUNT"
                  : "INVENTORY"}
            </span>
            <h2>
              {modal.type === "order-payment"
                ? `Ghi nhận đặt cọc / thanh toán · ${modal.order.order_code}`
                : modal.type === "new-staff"
                  ? "Tạo tài khoản nhân viên"
                  : modal.type === "reset-pw"
                    ? `Đặt lại mật khẩu · ${modal.targetUser.full_name}`
                    : modal.type === "stock"
                      ? `${modal.mode === "in" ? "Nhập kho" : "Xuất kho"} · ${modal.part.part_name}`
                      : "Thêm phụ tùng mới"}
            </h2>

            {modal.type === "order-payment" ? (
              (() => {
                const { total, paid, remaining } = getOrderMoney(modal.order);
                const entered = Math.max(0, Number(depositInput) || 0);
                const afterPaid = Math.min(total, paid + entered);
                const afterRemaining = Math.max(0, total - afterPaid);

                return (
                  <>
                    <div
                      style={{
                        background: "#f4f4f5",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        fontSize: "13px",
                        display: "grid",
                        gap: "6px",
                        marginBottom: "14px",
                      }}
                    >
                      <div>
                        Khách hàng: <b>{modal.order.customer_name}</b> (
                        {modal.order.customer_phone})
                      </div>
                      <div>
                        Phân loại:{" "}
                        <b>
                          {modal.order.category_labels ||
                            orderCategoryLabel(getOrderCategory(modal.order))}
                        </b>
                      </div>
                      <div>
                        Sản phẩm:{" "}
                        <b>
                          {modal.order.product_summary ||
                            modal.order.customer_note ||
                            "—"}
                        </b>
                      </div>
                      <div>
                        Tổng giá trị đơn: <b>{money(total)}</b>
                      </div>
                      <div>
                        Đã thanh toán trước đó:{" "}
                        <b style={{ color: "#16a34a" }}>{money(paid)}</b>
                      </div>
                      <div>
                        Còn lại hiện tại:{" "}
                        <b style={{ color: "#dc2626" }}>{money(remaining)}</b>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginBottom: "12px",
                      }}
                    >
                      <button
                        type="button"
                        className="dash-action"
                        onClick={() =>
                          setDepositInput(
                            String(
                              Math.min(remaining, Math.round(total * 0.2)),
                            ),
                          )
                        }
                      >
                        Cọc 20% (
                        {money(Math.min(remaining, Math.round(total * 0.2)))})
                      </button>
                      <button
                        type="button"
                        className="dash-action"
                        onClick={() =>
                          setDepositInput(
                            String(
                              Math.min(remaining, Math.round(total * 0.5)),
                            ),
                          )
                        }
                      >
                        Cọc 50% (
                        {money(Math.min(remaining, Math.round(total * 0.5)))})
                      </button>
                      <button
                        type="button"
                        className="dash-action success"
                        onClick={() => setDepositInput(String(remaining))}
                      >
                        Thanh toán nốt ({money(remaining)})
                      </button>
                    </div>

                    <label>
                      Phương thức thu
                      <select
                        name="payment_method"
                        value={paymentMethodInput}
                        onChange={(e) => setPaymentMethodInput(e.target.value)}
                      >
                        <option value="cash">Tiền mặt tại showroom</option>
                        <option value="bank_transfer">
                          Chuyển khoản ngân hàng
                        </option>
                      </select>
                    </label>

                    <label>
                      Số tiền khách đóng lần này (VNĐ)
                      <input
                        name="amount"
                        type="number"
                        min="1"
                        max={remaining}
                        required
                        value={depositInput}
                        onChange={(e) => setDepositInput(e.target.value)}
                      />
                    </label>

                    <div
                      style={{
                        fontSize: "13px",
                        color: "#3f3f46",
                        marginBottom: "12px",
                      }}
                    >
                      Sau khi thu: Đã trả{" "}
                      <b style={{ color: "#16a34a" }}>{money(afterPaid)}</b> ·
                      Còn lại{" "}
                      <b
                        style={{
                          color: afterRemaining > 0 ? "#dc2626" : "#16a34a",
                        }}
                      >
                        {money(afterRemaining)}
                      </b>
                    </div>

                    <label>
                      Ghi chú giao dịch
                      <input
                        name="note"
                        placeholder="Ví dụ: Khách đóng tiền cọc tại showroom"
                      />
                    </label>
                  </>
                );
              })()
            ) : modal.type === "new-staff" ? (
              <>
                <label>
                  Họ và tên
                  <input name="full_name" required placeholder="Nguyễn Văn B" />
                </label>
                <label>
                  Vai trò
                  <select name="role_code" required defaultValue="sales">
                    <option value="sales">Nhân viên tư vấn (Sales)</option>
                    <option value="technician">Kỹ thuật viên</option>
                    <option value="parts">Nhân viên phụ tùng</option>
                    <option value="accountant">Kế toán</option>
                    <option value="admin">Quản trị viên</option>
                  </select>
                </label>
                <label>
                  Số điện thoại (10 số)
                  <input
                    name="phone"
                    type="tel"
                    pattern="\d{10}"
                    maxLength="10"
                    required
                    placeholder="0912345678"
                  />
                </label>
                <label>
                  Email đăng nhập
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="nhanvien@neuralauto.vn"
                  />
                </label>
                <label>
                  Mật khẩu (ít nhất 6 ký tự)
                  <input
                    name="password"
                    type="text"
                    minLength="6"
                    required
                    placeholder="Nhập mật khẩu..."
                  />
                </label>
              </>
            ) : modal.type === "reset-pw" ? (
              <>
                <p className="dash-modal-note">
                  Tài khoản: <b>{modal.targetUser.email}</b> (
                  {modal.targetUser.phone})
                </p>
                <label>
                  Mật khẩu mới (ít nhất 6 ký tự)
                  <input
                    name="password"
                    type="text"
                    minLength="6"
                    required
                    placeholder="Nhập mật khẩu mới..."
                  />
                </label>
              </>
            ) : modal.type === "stock" ? (
              <>
                <p className="dash-modal-note">
                  Tồn hiện tại: <b>{modal.part.stock_quantity}</b>
                </p>
                <input type="hidden" name="type" value={modal.mode} />
                <label>
                  Số lượng
                  <input name="quantity" type="number" min="1" required />
                </label>
                <label>
                  Ghi chú
                  <input
                    name="note"
                    placeholder="Ví dụ: Nhập từ nhà cung cấp"
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  Tên phụ tùng
                  <input name="part_name" required />
                </label>
                <label>
                  Mã SKU
                  <input name="sku" required />
                </label>
                <label>
                  Danh mục
                  <input name="category" />
                </label>
                <label>
                  Giá bán (VNĐ)
                  <input name="price" type="number" min="0" required />
                </label>
                <label>
                  Số lượng ban đầu
                  <input
                    name="stock_quantity"
                    type="number"
                    min="0"
                    defaultValue="0"
                  />
                </label>
                <label>
                  Mô tả
                  <textarea name="description" rows="2" />
                </label>
                <label className="dash-check">
                  <input name="requires_installation" type="checkbox" /> Cần lắp
                  đặt tại showroom
                </label>
              </>
            )}
            <button className="dash-primary submit" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}

function ClockIcon(props) {
  return <CalendarDays {...props} />;
}
