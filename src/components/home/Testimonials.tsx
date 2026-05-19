import { TestimonialCard } from './TestimonialCard';
import { Star } from 'lucide-react';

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
    <section id="testimonials" className="relative py-20 px-8 bg-transparent overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute top-20 right-20 w-72 h-72 bg-primary/3 rounded-full blur-3xl" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-primary/3 rounded-full blur-3xl" />

      <div className="max-w-[1440px] mx-auto relative z-10">
        <div className="text-center mb-14">
          <div className="flex items-center justify-center gap-1 mb-3">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-5 h-5 fill-primary text-primary" />
            ))}
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">What Our Travelers Say</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.2 }}>
            Real Stories, Real Adventures
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Over 10,000+ travelers have explored Sri Lanka with us
          </p>
        </div>

        <div className="relative">
          {/* Large quote decoration */}
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-primary/10 text-[180px] leading-none font-serif -z-10">"</div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <div
                key={index}
                className={`${index === 1 ? 'md:-translate-y-8' : index === 2 ? 'md:translate-y-4' : ''} transition-transform hover:-translate-y-2`}
              >
                <TestimonialCard {...testimonial} />
              </div>
            ))}
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-8 max-w-3xl mx-auto">
          <div className="text-center">
            <p className="text-4xl text-primary mb-2" style={{ fontWeight: 700 }}>10K+</p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Happy Travelers</p>
          </div>
          <div className="text-center border-y sm:border-y-0 sm:border-x border-primary/10 py-6 sm:py-0">
            <p className="text-4xl text-primary mb-2" style={{ fontWeight: 700 }}>4.9</p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Average Rating</p>
          </div>
          <div className="text-center">
            <p className="text-4xl text-primary mb-2" style={{ fontWeight: 700 }}>15+</p>
            <p className="text-sm text-muted-foreground uppercase tracking-wide font-bold">Years Experience</p>
          </div>
        </div>
      </div>
    </section>
  );
}
