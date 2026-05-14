import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Star, MapPin, Clock } from 'lucide-react';
import Link from 'next/link';

export function PackagesSection() {
  const packages = [
    {
      id: "cultural-triangle", // TODO: Replace with real ID
      title: "Cultural Triangle Explorer",
      location: "Sigiriya, Dambulla, Polonnaruwa",
      duration: "7 Days / 6 Nights",
      price: "$899",
      rating: 5.0,
      reviews: 234,
      image: "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=400&h=300&fit=crop"
    },
    {
      id: "beach-wildlife", // TODO: Replace with real ID
      title: "Beach & Wildlife Safari",
      location: "Yala, Mirissa, Unawatuna",
      duration: "10 Days / 9 Nights",
      price: "$1,299",
      rating: 4.9,
      reviews: 189,
      image: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=400&h=300&fit=crop"
    },
    {
      id: "tea-country", // TODO: Replace with real ID
      title: "Tea Country Adventure",
      location: "Nuwara Eliya, Ella, Kandy",
      duration: "5 Days / 4 Nights",
      price: "$749",
      rating: 5.0,
      reviews: 312,
      image: "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=400&h=300&fit=crop"
    },
    {
      id: "coastal-paradise", // TODO: Replace with real ID
      title: "Coastal Paradise Tour",
      location: "Galle, Bentota, Hikkaduwa",
      duration: "6 Days / 5 Nights",
      price: "$850",
      rating: 4.8,
      reviews: 156,
      image: "https://images.unsplash.com/photo-1588416936097-41850ab3d86d?w=400&h=300&fit=crop"
    },
    {
      id: "ancient-wonders", // TODO: Replace with real ID
      title: "Ancient Wonders Journey",
      location: "Anuradhapura, Mihintale",
      duration: "4 Days / 3 Nights",
      price: "$650",
      rating: 4.9,
      reviews: 198,
      image: "https://images.unsplash.com/photo-1591176931475-e6a5d7e9fef6?w=400&h=300&fit=crop"
    },
    {
      id: "highland-escape", // TODO: Replace with real ID
      title: "Highland Escape",
      location: "Horton Plains, Knuckles Range",
      duration: "8 Days / 7 Nights",
      price: "$1,150",
      rating: 5.0,
      reviews: 145,
      image: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=400&h=300&fit=crop"
    }
  ];

  return (
    <section id="packages" className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Discover</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Tour Packages
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Carefully crafted journeys showcasing the best of Sri Lanka's heritage, nature, and culture
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
          {packages.map((pkg, index) => (
            <div
              key={index}
              className="bg-white rounded-xl overflow-hidden border border-primary/10 hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left"
            >
              <Link href={`/detail/${pkg.id}`} className="block h-56 overflow-hidden relative">
                <ImageWithFallback
                  src={pkg.image}
                  alt={pkg.title}
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="p-6">
                <Link href={`/detail/${pkg.id}`}>
                  <h3 className="text-primary text-xl mb-2 font-bold hover:text-primary/80 transition-colors">{pkg.title}</h3>
                </Link>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                  <MapPin className="w-4 h-4" />
                  <span>{pkg.location}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Clock className="w-4 h-4" />
                  <span>{pkg.duration}</span>
                </div>
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-4 h-4 ${i < Math.floor(pkg.rating) ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                  ))}
                  <span className="text-sm text-primary ml-2 font-bold">{pkg.rating} ({pkg.reviews} reviews)</span>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-primary/10">
                  <div>
                    <p className="text-xs text-muted-foreground font-bold">Starting from</p>
                    <p className="text-2xl text-primary font-bold">{pkg.price}</p>
                  </div>
                  <Link href={`/detail/${pkg.id}`} className="bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary/90 transition-colors font-bold">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link href="/packages" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            Explore More Packages
          </Link>
        </div>
      </div>
    </section>
  );
}
