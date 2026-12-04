import { motion } from "motion/react";
import { Plus, Orbit, AudioLines } from "lucide-react";
export default function FloatingIcons() {
  return (
    <div className="floating-icons">
      <motion.div
        className="float-chip float-one"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <Orbit size={17} />
        <span>
          Engineered
          <br />
          to inspire
        </span>
      </motion.div>
      <motion.div
        className="float-chip float-two"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <AudioLines size={18} />
        <span>
          Every detail
          <br />
          has a purpose
        </span>
        <Plus size={13} />
      </motion.div>
    </div>
  );
}
