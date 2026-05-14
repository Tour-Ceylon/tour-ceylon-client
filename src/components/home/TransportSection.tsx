import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Users, Star } from 'lucide-react';
import Link from 'next/link';

export function TransportSection() {
  const transports = [
    {
      title: "Private Car with Driver",
      capacity: "1-4 passengers",
      rating: 5.0,
      price: "$60",
      image: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=400&h=300&fit=crop"
    },
    {
      title: "Luxury Van Service",
      capacity: "5-8 passengers",
      rating: 4.9,
      price: "$95",
      image: "https://images.unsplash.com/photo-1464219789935-c2d9d9aba644?w=400&h=300&fit=crop"
    },
    {
      title: "Mini Coach",
      capacity: "9-15 passengers",
      rating: 4.8,
      price: "$130",
      image: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=400&h=300&fit=crop"
    },
    {
      title: "Airport Transfer",
      capacity: "1-6 passengers",
      rating: 5.0,
      price: "$45",
      image: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400&h=300&fit=crop"
    }
  ];

  return (
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Getting Around</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Transport
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Comfortable and reliable transportation options for your Sri Lankan journey
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {transports.map((transport, index) => (
            <Link
              key={index}
              href="/browse?tab=Transport"
              className="bg-white rounded-xl overflow-hidden border border-primary/10 hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left block"
            >
              <div className="h-48 overflow-hidden relative">
                <ImageWithFallback
                  src={transport.image}
                  alt={transport.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors">{transport.title}</h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                  <Users className="w-4 h-4" />
                  <span>{transport.capacity}</span>
                </div>
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-3 h-3 ${i < Math.floor(transport.rating) ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                  ))}
                  <span className="text-sm text-primary ml-1 font-bold">{transport.rating}</span>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-primary/10">
                  <div>
                    <p className="text-xs text-muted-foreground font-bold">Per day</p>
                    <p className="text-xl text-primary font-bold">{transport.price}</p>
                  </div>
                  <div className="bg-primary text-white px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors text-sm font-bold">
                    Reserve
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="text-center">
          <Link href="/browse?tab=Transport" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Transport Options
          </Link>
        </div>
      </div>
    </section>
  );
}
