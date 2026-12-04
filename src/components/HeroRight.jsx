import { motion } from "motion/react";
import { ArrowDownRight } from "lucide-react";
export default function HeroRight() {
  return (
    <motion.aside
      className="hero-right"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.85, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="hero-index">
        COLLECTION <span>№ 001</span>
      </div>
      <div className="hero-right-rule" />
      <p>
        Precision in every line.
        <br />
        Purpose in every detail.
      </p>
      <div className="hero-stat">
        <strong>01</strong>
        <span>
          Curated
          <br />
          performance
        </span>
      </div>
      <button className="round-arrow" aria-label="Xem thêm">
        <ArrowDownRight size={20} />
      </button>
    </motion.aside>
  );
}
