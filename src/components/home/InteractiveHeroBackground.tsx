"use client";

import React, { useState, useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'framer-motion';

/**
 * InteractiveHeroBackground
 * A TicketSpa-style interactive dot matrix background.
 * Uses scalable CSS radial gradients for perfect circular dots and 100% coverage.
 */

export const InteractiveHeroBackground = () => {
  const [mounted, setMounted] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  
  // Mouse tracking
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  
  // Smooth springs for mouse interaction to give premium feel
  const springX = useSpring(mouseX, { damping: 40, stiffness: 80 });
  const springY = useSpring(mouseY, { damping: 40, stiffness: 80 });

  useEffect(() => {
    setMounted(true);

    const handleWindowMouseMove = (e: MouseEvent) => {
      // Find the hero section to get relative coordinates
      const heroSection = document.getElementById('hero-section');
      if (heroSection) {
        const rect = heroSection.getBoundingClientRect();
        // Only track if mouse is within hero or near it
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          mouseX.set(e.clientX - rect.left);
          mouseY.set(e.clientY - rect.top);
        }
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    return () => window.removeEventListener('mousemove', handleWindowMouseMove);
  }, [mouseX, mouseY]);

  const handleClick = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const id = Date.now();
    setRipples(prev => [...prev, { id, x, y }]);
    
    // Auto-remove ripple after animation ends
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 1500);
  };

  // Increased mask size for a stronger, larger glow
  const mouseGlowMask = useTransform(
    [springX, springY],
    ([x, y]) => `radial-gradient(circle 450px at ${x}px ${y}px, black 0%, transparent 100%)`
  );

  if (!mounted) return <div className="absolute inset-0 bg-white" />;

  // Highly performant, perfectly round, infinite dot pattern
  const dotPattern = {
    backgroundImage: `radial-gradient(circle at center, #051f36 2px, transparent 2.5px)`,
    backgroundSize: '40px 40px',
    backgroundPosition: '0 0'
  };

  return (
    <div 
      className="absolute inset-0 overflow-hidden pointer-events-auto z-0 bg-white"
      onClick={handleClick}
    >
      {/* Layer 1: Base Matrix Dots (Subtle coverage) */}
      <div 
        className="absolute inset-0 opacity-[0.08]"
        style={dotPattern}
      />
|
      {/* Layer 2: Mouse Proximity Matrix (Lighter, softer glow) */}
      <motion.div 
        className="absolute inset-0"
        style={{
          maskImage: mouseGlowMask,
          WebkitMaskImage: mouseGlowMask,
        }}
      >
        <div 
          className="absolute inset-0 opacity-40"
          style={{
            ...dotPattern,
            filter: 'drop-shadow(0 0 4px rgba(5,31,54,0.4))'
          }}
        />
      </motion.div>

      {/* Layer 3: Click Ripple Effect (Softer) */}
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.div
            key={r.id}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            style={{
              maskImage: `radial-gradient(circle 450px at ${r.x}px ${r.y}px, black 0%, transparent 100%)`,
              WebkitMaskImage: `radial-gradient(circle 450px at ${r.x}px ${r.y}px, black 0%, transparent 100%)`,
            }}
          >
            {/* The expanding ring mask for the ripple wave effect */}
            <motion.div
              className="absolute inset-0"
              initial={{ clipPath: `circle(0px at ${r.x}px ${r.y}px)` }}
              animate={{ clipPath: `circle(800px at ${r.x}px ${r.y}px)` }}
              transition={{ duration: 1.5, ease: "easeOut" }}
            >
              <div 
                className="absolute inset-0 opacity-50"
                style={{
                  ...dotPattern,
                  filter: 'drop-shadow(0 0 8px rgba(5,31,54,0.5))'
                }}
              />
            </motion.div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Fade out transition at the bottom to blend with content */}
      <div 
        className="absolute bottom-0 left-0 w-full h-48 pointer-events-none"
        style={{ 
          background: 'linear-gradient(180deg, transparent 0%, white 100%)'
        }}
      />
    </div>
  );
};
