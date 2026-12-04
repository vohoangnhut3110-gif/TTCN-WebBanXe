import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
export default function ParcelBox() {
  return (
    <motion.div
      className="parcel-box"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="parcel-icon">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div>
        <small>YOUR NEXT CHAPTER</small>
        <strong>Starts here.</strong>
      </div>
      <ArrowUpRight size={17} />
    </motion.div>
  );
}
