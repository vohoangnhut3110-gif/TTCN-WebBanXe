import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, LoaderCircle, X } from "lucide-react";

const API = import.meta.env.VITE_API_URL || "";

const BANK_CONFIG = {
  bankId: "MB",
  accountNo: "0937471898",
  accountName: "VO HOANG NHUT",
  template: "compact2",
};

const money = (v) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(v) || 0);

export default function QrPaymentModal({
  orders = [],
  defaultDepositPercent = 20,
  onClose,
  onAllPaid,
}) {
  const orderList = Array.isArray(orders) ? orders : orders ? [orders] : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedPercent, setSelectedPercent] = useState(defaultDepositPercent);
  const [paidMap, setPaidMap] = useState({});
  const [copied, setCopied] = useState("");

  const paidMapRef = useRef({});
  const onAllPaidRef = useRef(onAllPaid);
  const completedRef = useRef(false);

  useEffect(() => {
    onAllPaidRef.current = onAllPaid;
  }, [onAllPaid]);

  const currentOrder = orderList[activeIndex] || orderList[0];
  const currentPaidInfo = currentOrder ? paidMap[currentOrder.order_id] : null;

  const totalAmount = Math.max(0, Number(currentOrder?.total_amount) || 0);
  const payAmount =
    selectedPercent === 100
      ? totalAmount
      : Math.round((totalAmount * selectedPercent) / 100);

  const transferContent = `COC ${String(currentOrder?.order_code || "").replace(/-/g, "")}`;

  const qrUrl = currentOrder
    ? `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-${BANK_CONFIG.template}.png?amount=${payAmount}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(BANK_CONFIG.accountName)}`
    : "";

  const copyText = (text, key) => {
    navigator.clipboard?.writeText(String(text));
    setCopied(key);
    setTimeout(() => setCopied(""), 2000);
  };
  useEffect(() => {
    if (!orderList.length) return;

    let isUnmounted = false;
    let closeTimer = null;

    const checkAllPayments = async () => {
      if (isUnmounted || completedRef.current) return;

      const unpaidOrders = orderList.filter(
        (ord) => ord?.order_id && !paidMapRef.current[ord.order_id],
      );
      if (!unpaidOrders.length) return;

      let hasNewPaid = false;

      await Promise.all(
        unpaidOrders.map(async (ord) => {
          try {
            const res = await fetch(
              `${API}/api/orders/${ord.order_id}/payment-status?t=${Date.now()}`,
              { cache: "no-store" },
            );
            if (!res.ok || isUnmounted) return;
            const data = await res.json();

            const isPaid =
              Number(data.paid_amount) > 0 ||
              ["deposit_paid", "paid", "completed"].includes(data.order_status);

            if (isPaid) {
              paidMapRef.current[ord.order_id] = data;
              hasNewPaid = true;
            }
          } catch {
            
          }
        }),
      );

      if (!hasNewPaid || isUnmounted) return;

      const nextPaidMap = { ...paidMapRef.current };
      setPaidMap(nextPaidMap);

      const allDone = orderList.every((o) => nextPaidMap[o.order_id]);
      if (allDone && !completedRef.current) {
        completedRef.current = true;
        closeTimer = setTimeout(() => {
          if (!isUnmounted) {
            onAllPaidRef.current?.(nextPaidMap);
          }
        }, 2000);
      } else {
        const nextUnpaidIdx = orderList.findIndex(
          (o) => !nextPaidMap[o.order_id],
        );
        if (nextUnpaidIdx !== -1) {
          setActiveIndex(nextUnpaidIdx);
        }
      }
    };

    checkAllPayments();
    const interval = setInterval(checkAllPayments, 2000);

    return () => {
      isUnmounted = true;
      clearInterval(interval);
      if (closeTimer) clearTimeout(closeTimer);
    };
  }, [orderList]);

  if (!currentOrder) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.65)",
        display: "grid",
        placeItems: "center",
        zIndex: 9999,
        padding: "16px",
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: "16px",
          maxWidth: "470px",
          width: "100%",
          padding: "24px",
          position: "relative",
          boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
          maxHeight: "92vh",
          overflowY: "auto",
        }}
      >
        <button
          type="button"
          onClick={
            currentPaidInfo ? () => onAllPaidRef.current?.(paidMap) : onClose
          }
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            border: "none",
            background: "#f4f4f5",
            borderRadius: "50%",
            width: 32,
            height: 32,
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
          }}
        >
          <X size={18} />
        </button>

        {orderList.length > 1 && (
          <div
            style={{
              display: "flex",
              gap: "6px",
              flexWrap: "wrap",
              marginBottom: "14px",
              paddingRight: "32px",
            }}
          >
            {orderList.map((ord, idx) => {
              const isDone = Boolean(paidMap[ord.order_id]);
              const isActive = idx === activeIndex;
              return (
                <button
                  key={ord.order_id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: isActive
                      ? "1.5px solid #18181b"
                      : "1px solid #e4e4e7",
                    background: isDone
                      ? "#dcfce7"
                      : isActive
                        ? "#18181b"
                        : "#fff",
                    color: isDone ? "#166534" : isActive ? "#fff" : "#3f3f46",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Đơn {idx + 1}: {ord.category_label || "Sản phẩm"}{" "}
                  {isDone ? "✓" : ""}
                </button>
              );
            })}
          </div>
        )}

        {currentPaidInfo ? (
          <div style={{ textAlign: "center", padding: "28px 12px" }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                background: "#dcfce7",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 16px",
              }}
            >
              <CheckCircle2 size={44} color="#16a34a" />
            </div>
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: "22px",
                fontWeight: 700,
                color: "#15803d",
              }}
            >
              Thanh toán thành công!
            </h3>
            <p
              style={{
                margin: "0 0 16px",
                color: "#3f3f46",
                fontSize: "14px",
                lineHeight: 1.5,
              }}
            >
              Đơn hàng <b>{currentPaidInfo.order_code}</b> đã nhận{" "}
              <b style={{ color: "#16a34a" }}>
                {money(currentPaidInfo.paid_amount)}
              </b>
              . Đang cập nhật giỏ hàng...
            </p>
            <button
              type="button"
              onClick={() => onAllPaidRef.current?.(paidMap)}
              style={{
                padding: "10px 24px",
                borderRadius: "10px",
                border: "none",
                background: "#16a34a",
                color: "#fff",
                fontWeight: 600,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Hoàn tất ngay
            </button>
          </div>
        ) : (
          <>
            <h3 style={{ margin: "0 0 4px", fontSize: "18px" }}>
              Quét mã QR đặt cọc ({currentOrder.category_label || "Đơn hàng"})
            </h3>
            <p
              style={{ margin: "0 0 14px", fontSize: "13px", color: "#71717a" }}
            >
              Mã đơn: <b>{currentOrder.order_code}</b> · Tổng đơn:{" "}
              <b>{money(totalAmount)}</b>
            </p>

            <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
              {[
                [20, "Cọc 20%"],
                [50, "Cọc 50%"],
                [100, "Trả đủ 100%"],
              ].map(([pct, label]) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setSelectedPercent(pct)}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "8px",
                    border:
                      selectedPercent === pct
                        ? "1.5px solid #18181b"
                        : "1px solid #e4e4e7",
                    background: selectedPercent === pct ? "#18181b" : "#fff",
                    color: selectedPercent === pct ? "#fff" : "#3f3f46",
                    fontWeight: 600,
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div
              style={{
                background: "#f8fafc",
                borderRadius: "12px",
                padding: "12px",
                textAlign: "center",
                border: "1px solid #e2e8f0",
                marginBottom: "14px",
              }}
            >
              <img
                src={qrUrl}
                alt="Mã QR chuyển khoản VietQR"
                style={{
                  width: "240px",
                  maxWidth: "100%",
                  borderRadius: "8px",
                  display: "block",
                  margin: "0 auto",
                }}
              />
            </div>

            <div
              style={{
                background: "#f4f4f5",
                borderRadius: "10px",
                padding: "12px",
                fontSize: "13px",
                display: "grid",
                gap: "8px",
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>
                  Số tiền:{" "}
                  <strong style={{ color: "#dc2626" }}>
                    {money(payAmount)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => copyText(payAmount, "amount")}
                  style={copyBtnStyle}
                >
                  <Copy size={12} /> {copied === "amount" ? "Đã chép" : "Chép"}
                </button>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>
                  STK ({BANK_CONFIG.bankId}): <b>{BANK_CONFIG.accountNo}</b>
                </span>
                <button
                  type="button"
                  onClick={() => copyText(BANK_CONFIG.accountNo, "stk")}
                  style={copyBtnStyle}
                >
                  <Copy size={12} /> {copied === "stk" ? "Đã chép" : "Chép"}
                </button>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>
                  Nội dung: <b>{transferContent}</b>
                </span>
                <button
                  type="button"
                  onClick={() => copyText(transferContent, "nd")}
                  style={copyBtnStyle}
                >
                  <Copy size={12} /> {copied === "nd" ? "Đã chép" : "Chép"}
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                fontSize: "13px",
                color: "#52525b",
                marginBottom: "12px",
              }}
            >
              <LoaderCircle size={16} className="spin" />
              <span>Hệ thống đang tự động chờ xác nhận chuyển khoản...</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "10px",
                border: "1px solid #d4d4d8",
                background: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Đóng
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const copyBtnStyle = {
  border: "1px solid #d4d4d8",
  background: "#fff",
  borderRadius: "6px",
  padding: "3px 8px",
  fontSize: "12px",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
};
