"use client";

import { TestimonialCard } from './TestimonialCard';
import { Star } from 'lucide-react';
import { Reveal, RevealGroup, RevealItem, CountUp } from '@/components/motion/Reveal';

export function Testimonials() {
  const testimonials = [
    {
      name: "Sarah Mitchell",
      location: "London, UK",
      rating: 5,
      avatar: "SM",
      text: "An absolutely incredible experience! Our guide was knowledgeable and the itinerary was perfectly paced. Tour Ceylon exceeded all expectations."
    },
    {
      name: "David Chen",
      location: "Singapore",
      rating: 5,
      avatar: "DC",
      text: "From the ancient temples to the tea plantations, every moment was magical. The attention to detail and customer service was outstanding."
    },
    {
      name: "Emma Rodriguez",
      location: "Barcelona, Spain",
      rating: 5,
      avatar: "ER",
      text: "Best travel decision we've made! The wildlife safari was breathtaking and the beach resorts were paradise. Highly recommended!"
    }
  ];

  return (
    <section id="testimonials" className="relative py-20 px-8 bg-muted overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute top-20 right-20 w-72 h-72 bg-primary/3 rounded-full blur-3xl" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-primary/3 rounded-full blur-3xl" />

      <div className="max-w-[1440px] mx-auto relative z-10">
        <Reveal className="text-center mb-14">
          <div className="flex items-center justify-center gap-1 mb-3">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-5 h-5 fill-accent text-accent" />
            ))}
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-accent mb-3 font-bold">What Our Travelers Say</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.2 }}>
            Real Stories, Real Adventures
          </h2>
          <p className="text-muted-foreground text-sm max-w-2xl mx-auto">
            Over 10,000+ travelers have explored Sri Lanka with us
          </p>
        </Reveal>

        <div className="relative">
          {/* Large quote decoration */}
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-primary/10 text-[180px] leading-none font-serif -z-10">"</div>

          <RevealGroup className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <RevealItem
                key={index}
                className={`${index === 1 ? 'md:-translate-y-8' : index === 2 ? 'md:translate-y-4' : ''}`}
              >
                <TestimonialCard {...testimonial} />
              </RevealItem>
            ))}
          </RevealGroup>
        </div>

        {/* Stats bar */}
        <RevealGroup className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-8 max-w-3xl mx-auto">
          <RevealItem className="text-center">
            <p className="text-4xl text-accent mb-2" style={{ fontWeight: 700 }}>
              <CountUp value={10} suffix="K+" />
            </p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Happy Travelers</p>
          </RevealItem>
          <RevealItem className="text-center border-y sm:border-y-0 sm:border-x border-primary/10 py-6 sm:py-0">
            <p className="text-4xl text-accent mb-2" style={{ fontWeight: 700 }}>
              <CountUp value={4.9} decimals={1} />
            </p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Average Rating</p>
          </RevealItem>
          <RevealItem className="text-center">
            <p className="text-4xl text-accent mb-2" style={{ fontWeight: 700 }}>
              <CountUp value={15} suffix="+" />
            </p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Years Experience</p>
          </RevealItem>
        </RevealGroup>
      </div>
    </section>
  );
}
