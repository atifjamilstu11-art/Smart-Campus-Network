import { motion, useScroll, useSpring, type HTMLMotionProps } from 'motion/react';

export const SPRING_SMOOTH = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.72,
};

const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 240,
  damping: 28,
  mass: 1,
};

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const VIEWPORT_ONCE = {
  once: true,
  amount: 'some' as const,
  margin: '160px 0px 160px 0px',
};

interface MotionRevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  y?: number;
  immediate?: boolean;
}

export function MotionReveal({
  children,
  delay = 0,
  y = 18,
  immediate = false,
  className,
  ...rest
}: MotionRevealProps) {
  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SPRING_SOFT, delay }}
        className={className}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ ...SPRING_SOFT, delay }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps extends HTMLMotionProps<'div'> {
  stagger?: number;
  delayChildren?: number;
  immediate?: boolean;
}

export function StaggerGroup({
  children,
  stagger = 0.06,
  delayChildren = 0.04,
  immediate = false,
  className,
  ...rest
}: StaggerGroupProps) {
  const variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stagger,
        delayChildren,
      },
    },
  };

  if (immediate) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        animate="visible"
        className={className}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps extends HTMLMotionProps<'div'> {
  y?: number;
}

export function StaggerItem({ children, y = 16, className, ...rest }: StaggerItemProps) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: SPRING_SMOOTH,
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface InteractiveCardProps extends HTMLMotionProps<'div'> {
  lift?: number;
}

export function InteractiveCard({
  children,
  lift = 3,
  className,
  ...rest
}: InteractiveCardProps) {
  return (
    <motion.div
      whileHover={{ y: -lift }}
      transition={SPRING_SNAPPY}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface MotionButtonProps extends HTMLMotionProps<'button'> {
  scaleTap?: number;
}

export function MotionButton({
  children,
  scaleTap = 0.97,
  className,
  ...rest
}: MotionButtonProps) {
  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: scaleTap }}
      transition={SPRING_SNAPPY}
      className={className}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-[#0F766E]"
    />
  );
}
