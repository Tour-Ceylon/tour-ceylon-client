import { Star } from 'lucide-react';

interface TestimonialCardProps {
  name: string;
  location: string;
  rating: number;
  text: string;
  avatar: string;
}

export function TestimonialCard({ name, location, rating, text, avatar }: TestimonialCardProps) {
  return (
    <div
      className="bg-card p-8 rounded-2xl relative overflow-hidden group hover:scale-[1.02] hover:shadow-2xl transition-[transform,box-shadow] duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none text-left"
      style={{
        boxShadow: '0 20px 40px rgba(10, 25, 47, 0.08), 0 8px 16px rgba(10, 25, 47, 0.04)'
      }}
    >
      {/* Decorative gradient corner */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-primary/10 to-transparent rounded-bl-full" />

      {/* Star rating */}
      <div className="flex gap-1 mb-4">
        {[...Array(rating)].map((_, i) => (
          <Star key={i} className="w-4 h-4 fill-accent text-accent" />
        ))}
      </div>

      <p className="text-foreground text-base leading-relaxed mb-6 relative z-10">{text}</p>

      <div className="flex items-center gap-4">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center text-primary-foreground relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, var(--navy-medium) 0%, var(--navy-dark) 100%)'
          }}
        >
          <span className="text-base font-semibold">{avatar}</span>
        </div>
        <div>
          <p className="text-primary font-bold">{name}</p>
          <p className="text-muted-foreground text-sm">{location}</p>
        </div>
      </div>

      {/* Hover effect border */}
      <div className="absolute inset-0 border-2 border-primary/0 group-hover:border-primary/20 rounded-2xl transition-colors pointer-events-none" />
    </div>
  );
}
