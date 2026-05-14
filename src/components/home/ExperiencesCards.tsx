import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Users } from 'lucide-react';
import Link from 'next/link';

export function ExperiencesCards() {
  const experiences = [
    {
      title: "Wildlife Safari Adventure",
      description: "Encounter elephants, leopards, and exotic birds in their natural habitat",
      image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=400&h=300&fit=crop",
      participants: "2-8 people"
    },
    {
      title: "Tea Plantation Tour",
      description: "Explore lush tea estates and learn the art of Ceylon tea making",
      image: "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=400&h=300&fit=crop",
      participants: "2-12 people"
    },
    {
      title: "Whale Watching Excursion",
      description: "Witness majestic blue whales and dolphins in Mirissa waters",
      image: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=300&fit=crop",
      participants: "4-15 people"
    },
    {
      title: "Cultural Heritage Walk",
      description: "Discover ancient temples, palaces, and UNESCO World Heritage sites",
      image: "https://images.unsplash.com/photo-1591176931475-e6a5d7e9fef6?w=400&h=300&fit=crop",
      participants: "2-10 people"
    }
  ];

  return (
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Unique Activities</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Experiences
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Immerse yourself in authentic Sri Lankan adventures and create unforgettable memories
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {experiences.map((exp, index) => (
            <Link
              key={index}
              href="/browse?tab=Experiences"
              className="bg-white rounded-2xl overflow-hidden hover:shadow-xl hover:-translate-y-2 transition-all duration-300 group text-left border border-primary/5 block"
            >
              <div className="h-48 overflow-hidden relative">
                <ImageWithFallback
                  src={exp.image}
                  alt={exp.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
              </div>
              <div className="p-6">
                <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors">{exp.title}</h3>
                <p className="text-foreground text-sm leading-relaxed mb-4">{exp.description}</p>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span className="font-bold">{exp.participants}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="text-center">
          <Link href="/browse?tab=Experiences" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Experiences
          </Link>
        </div>
      </div>
    </section>
  );
}
