import { PackageCard } from './PackageCard';

export function FeaturedPackages() {
  const packages = [
    {
      title: "Cultural Triangle Explorer",
      price: "$899",
      duration: "7 Days / 6 Nights",
      image: "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=400&h=300&fit=crop"
    },
    {
      title: "Beach & Wildlife Safari",
      price: "$1,299",
      duration: "10 Days / 9 Nights",
      image: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=400&h=300&fit=crop"
    },
    {
      title: "Tea Country Adventure",
      price: "$749",
      duration: "5 Days / 4 Nights",
      image: "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=400&h=300&fit=crop"
    }
  ];

  return (
    <section id="packages" className="relative bg-background pt-32 pb-20 px-8">
      {/* Thin accent line at top */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-primary/10" />

      <div className="max-w-[1440px] mx-auto">
        {/* Overlapping Title */}
        <div className="relative mb-16 text-left">
          <div className="lg:absolute lg:-top-8 left-0">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2 font-bold">Curated Journeys</p>
            <h2 className="text-primary leading-tight font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 4.5rem)' }}>
              Featured<br />Experiences
            </h2>
          </div>
        </div>

        {/* Overlapping Grid - Cards bleeding past edges */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 relative mt-24">
          <div className="col-span-1 md:col-span-1 lg:col-span-4 relative lg:-top-12">
            <PackageCard {...packages[0]} />
          </div>
          <div className="col-span-1 md:col-span-1 lg:col-span-4">
            <PackageCard {...packages[1]} />
          </div>
          <div className="col-span-1 md:col-span-1 lg:col-span-4 relative lg:-top-12 mt-6 md:mt-0">
            <PackageCard {...packages[2]} />
          </div>
        </div>

        <div className="flex justify-end mt-12">
          <button className="text-primary text-sm uppercase tracking-wide hover:translate-x-2 transition-transform flex items-center gap-2 font-bold">
            Explore All Tours
            <span>→</span>
          </button>
        </div>
      </div>
    </section>
  );
}
