import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { MapPin, Star, Wifi, Coffee } from 'lucide-react';
import Link from 'next/link';

export function StaysSection() {
  const stays = [
    {
      title: "Beachfront Villa Mirissa",
      location: "Mirissa, Southern Coast",
      rating: 5.0,
      price: "$180",
      image: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=400&h=300&fit=crop"
    },
    {
      title: "Kandy Heritage Hotel",
      location: "Kandy, Central Province",
      rating: 4.8,
      price: "$120",
      image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=300&fit=crop"
    },
    {
      title: "Ella Mountain Resort",
      location: "Ella, Uva Province",
      rating: 4.9,
      price: "$150",
      image: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=400&h=300&fit=crop"
    },
    {
      title: "Galle Fort Boutique",
      location: "Galle, Southern Province",
      rating: 5.0,
      price: "$200",
      image: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=400&h=300&fit=crop"
    }
  ];

  return (
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Accommodation</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Stays
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Comfortable and authentic accommodations across Sri Lanka's most beautiful destinations
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {stays.map((stay, index) => (
            <Link
              key={index}
              href="/browse?tab=Stays"
              className="bg-white rounded-xl overflow-hidden hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left border border-primary/5 block"
            >
              <div className="h-48 overflow-hidden relative">
                <ImageWithFallback
                  src={stay.image}
                  alt={stay.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors">{stay.title}</h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                  <MapPin className="w-4 h-4" />
                  <span>{stay.location}</span>
                </div>
                <div className="flex items-center gap-1 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-3 h-3 ${i < Math.floor(stay.rating) ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                  ))}
                  <span className="text-sm text-primary ml-1 font-bold">{stay.rating}</span>
                </div>
                <div className="flex items-center gap-3 mb-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Wifi className="w-3 h-3" />
                    <span>WiFi</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Coffee className="w-3 h-3" />
                    <span>Breakfast</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-primary/10">
                  <div>
                    <p className="text-xs text-muted-foreground font-bold">Per night</p>
                    <p className="text-xl text-primary font-bold">{stay.price}</p>
                  </div>
                  <div className="bg-primary text-white px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors text-sm font-bold">
                    Book
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="text-center">
          <Link href="/browse?tab=Stays" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Stays
          </Link>
        </div>
      </div>
    </section>
  );
}
