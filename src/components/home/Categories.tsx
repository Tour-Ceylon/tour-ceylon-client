import { Home, Compass, Footprints, Car, Package } from 'lucide-react';
import { CategoryCard } from './CategoryCard';

export function Categories() {
  const categories = [
    { icon: Package, label: "Packages", href: "/packages" },
    { icon: Home, label: "Stays", href: "/browse?tab=Stays" },
    { icon: Compass, label: "Experiences", href: "/browse?tab=Experiences" },
    { icon: Footprints, label: "Safaris", href: "/browse?tab=Safaris" },
    { icon: Car, label: "Transport", href: "/browse?tab=Transport" }
  ];

  return (
    <section id="categories" className="relative py-24 px-8 bg-gradient-to-b from-white to-primary/5">
      <div className="max-w-[1440px] mx-auto">
        <div className="mb-12 text-left">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2 font-bold">Explore By</p>
          <h2 className="text-primary font-bold" style={{ fontSize: 'clamp(2rem, 3vw, 3rem)' }}>
            Categories
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-1">
          {categories.map((category, index) => (
            <CategoryCard key={index} {...category} />
          ))}
        </div>
      </div>
    </section>
  );
}
