import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
const ease = [0.16, 1, 0.3, 1];
export default function HeroLeft({ navigate }) {
  return (
    <div className="hero-left">
      <motion.div
        className="hero-kicker"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, duration: 0.8, ease }}
      >
        <span className="status-pulse" /> THE NEXT ERA OF DRIVING{" "}
        <span className="kicker-year">/ 2026</span>
      </motion.div>
      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.9, ease }}
      >
        Drive beyond
        <br />
        <em>the ordinary.</em>
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.78, duration: 0.8, ease }}
      >
        Những cỗ máy được tuyển chọn. Công nghệ dẫn lối. Trải nghiệm lái xe theo
        cách hoàn toàn khác biệt.
      </motion.p>
      <motion.div
        className="hero-buttons"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.95, duration: 0.8, ease }}
      >
        <button className="btn btn-dark" onClick={() => navigate("products")}>
          Khám phá bộ sưu tập <ArrowUpRight size={16} />
        </button>
        <button className="btn btn-outline" onClick={() => navigate("service")}>
          Dịch vụ của chúng tôi
        </button>
      </motion.div>
    </div>
  );
}
