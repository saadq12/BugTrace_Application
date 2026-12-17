import { motion, type HTMLMotionProps } from "motion/react";

import { revealVariants, type RevealVariant } from "../../animations/variants";

type AnimatedSectionProps = Omit<
  HTMLMotionProps<"section">,
  "initial" | "whileInView" | "viewport" | "variants"
> & {
  variant?: RevealVariant;
};

export default function AnimatedSection({
  variant = "fadeUp",
  children,
  ...props
}: AnimatedSectionProps) {
  return (
    <motion.section
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.16 }}
      variants={revealVariants[variant]}
      {...props}
    >
      {children}
    </motion.section>
  );
}
