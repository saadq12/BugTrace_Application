import type { Variants } from "motion/react";

export const revealVariants = {
  fadeUp: {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.42, ease: "easeOut" },
    },
  },
  fadeIn: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.45, ease: "easeOut" },
    },
  },
  fadeLeft: {
    hidden: { opacity: 0, x: 18 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.42, ease: "easeOut" },
    },
  },
  fadeRight: {
    hidden: { opacity: 0, x: -18 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.42, ease: "easeOut" },
    },
  },
  scaleIn: {
    hidden: { opacity: 0, scale: 0.97 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { duration: 0.42, ease: "easeOut" },
    },
  },
} satisfies Record<string, Variants>;

export type RevealVariant = keyof typeof revealVariants;

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.075 },
  },
};

export const staggerItem = revealVariants.fadeUp;
