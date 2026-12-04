import { motion } from "motion/react";
export default function Pings() {
  return (
    <div className="pings" aria-hidden="true">
      <motion.span
        className="ping ping-a"
        animate={{ scale: [1, 1.35, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      />
      <span className="ping-line line-a" />
      <motion.span
        className="ping ping-b"
        animate={{ scale: [1, 1.25, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2.8, repeat: Infinity, delay: 0.4 }}
      />
      <span className="ping-line line-b" />
      <span className="ping-label label-a">AERODYNAMIC / 01</span>
      <span className="ping-label label-b">FORM FOLLOWS FUNCTION</span>
    </div>
  );
}
