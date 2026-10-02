"use client";

import React, { useEffect, useRef, useState } from 'react';

/**
 * InteractiveHeroBackground
 * High-density clean dot matrix background in brand color #051f36.
 * Renders closely spaced dots (24px spacing) in neat columns and rows.
 * Implements a balanced hover zone (280px hover / 390px glow) using
 * cosine falloff for a smooth, premium dissolve, subtle repulsion, and outer halos.
 */
export const InteractiveHeroBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = canvas.width = canvas.offsetWidth;
    let height = canvas.height = canvas.offsetHeight;

    // Mouse coordinate tracking
    let mouse = { x: -1000, y: -1000, active: false };

    // Balanced Density and Styling Settings
    const dotSpacing = 24;
    const baseRadius = 0.9;
    const maxRadius = 1.75;
    const baseOpacity = 0.06;   // slightly more visible on dark bg
    const maxHoverOpacity = 0.5; // brighter hover on dark bg
    const hoverRadius = 280;
    const glowRadius = 390;

    interface Dot {
      originX: number;
      originY: number;
      currentX: number;
      currentY: number;
      currentOpacity: number;
      currentRadius: number;
    }

    let dots: Dot[] = [];

    const initDots = () => {
      dots = [];
      const cols = Math.ceil(width / dotSpacing) + 1;
      const rows = Math.ceil(height / dotSpacing) + 1;

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const x = c * dotSpacing;
          const y = r * dotSpacing;
          dots.push({
            originX: x,
            originY: y,
            currentX: x,
            currentY: y,
            currentOpacity: baseOpacity,
            currentRadius: baseRadius,
          });
        }
      }
    };

    initDots();

    // Event Handlers
    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
      initDots();
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Track cursor position inside/near the hero boundary
      if (x >= -60 && x <= rect.width + 60 && y >= -60 && y <= rect.height + 60) {
        mouse.x = x;
        mouse.y = y;
        mouse.active = true;
      } else {
        mouse.active = false;
      }
    };

    const handleWindowMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleWindowMouseMove);
    document.addEventListener('mouseleave', handleWindowMouseLeave);

    const animate = () => {
      ctx.clearRect(0, 0, width, height);

      dots.forEach(dot => {
        let targetOpacity = baseOpacity;
        let targetRadius = baseRadius;
        let targetX = dot.originX;
        let targetY = dot.originY;
        let showHalo = false;
        let haloOpacity = 0;

        if (mouse.active) {
          const dx = dot.originX - mouse.x;
          const dy = dot.originY - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          // 1. Outer atmospheric halo boundary (390px)
          if (dist < glowRadius) {
            showHalo = true;
            // Soft glow gradient intensity
            haloOpacity = 0.07 * Math.pow(1 - dist / glowRadius, 1.8);

            // 2. Inner interaction zone (280px)
            if (dist < hoverRadius) {
              // Cosine curve for a smooth dissolve
              const easeFactor = Math.cos((dist / hoverRadius) * (Math.PI / 2));

              // Brighten
              targetOpacity = baseOpacity + (maxHoverOpacity - baseOpacity) * easeFactor;

              // Scale size
              targetRadius = baseRadius + (maxRadius - baseRadius) * easeFactor;

              // Repulsion (closest dots shift most, max 5px push)
              if (dist > 0) {
                const repulsionForce = Math.pow(easeFactor, 1.4) * 5;
                targetX = dot.originX + (dx / dist) * repulsionForce;
                targetY = dot.originY + (dy / dist) * repulsionForce;
              }
            }
          }
        }

        // Smooth animations with frame interpolation
        dot.currentOpacity += (targetOpacity - dot.currentOpacity) * 0.12;
        dot.currentRadius += (targetRadius - dot.currentRadius) * 0.12;
        dot.currentX += (targetX - dot.currentX) * 0.12;
        dot.currentY += (targetY - dot.currentY) * 0.12;

        // Render soft atmospheric glow halo ring
        if (showHalo && mouse.active) {
          ctx.beginPath();
          ctx.arc(dot.currentX, dot.currentY, dot.currentRadius * 2.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(201, 169, 97, ${haloOpacity})`; // gold halo
          ctx.fill();
        }

        // Render main dot (cream/gold tinted on navy)
        ctx.beginPath();
        ctx.arc(dot.currentX, dot.currentY, dot.currentRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245, 241, 232, ${dot.currentOpacity})`; // cream dots
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      document.removeEventListener('mouseleave', handleWindowMouseLeave);
      cancelAnimationFrame(animationFrameId);
    };
  }, [mounted]);

  if (!mounted) return <div className="absolute inset-0 bg-primary" />;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 bg-primary">
      <canvas 
        ref={canvasRef} 
        className="w-full h-full block"
      />
      {/* Bottom fade blending layer */}
      <div 
        className="absolute bottom-0 left-0 w-full h-24 pointer-events-none"
        style={{ 
          background: 'linear-gradient(180deg, transparent 0%, var(--navy-dark) 100%)'
        }}
      />
    </div>
  );
};
