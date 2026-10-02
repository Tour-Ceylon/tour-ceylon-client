import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { ArrowUpRight } from 'lucide-react';

interface PackageCardProps {
  title: string;
  price: string;
  image: string;
  duration: string;
}

export function PackageCard({ title, price, image, duration }: PackageCardProps) {
  return (
    <div
      className="group bg-white overflow-hidden hover:-translate-y-2 hover:scale-[1.02] hover:shadow-2xl transition-[transform,box-shadow] duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none text-left"
      style={{
        boxShadow: '0 1px 3px rgba(10, 25, 47, 0.06)'
      }}
    >
      <div className="h-72 overflow-hidden relative">
        <ImageWithFallback
          src={image}
          alt={title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out motion-reduce:transform-none motion-reduce:transition-none"
        />
        {/* Thin accent line overlaying image */}
        <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-primary/20" />
      </div>
      <div className="p-6 relative">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 font-bold">{duration}</p>
            <h3 className="text-primary text-xl leading-tight font-bold">{title}</h3>
          </div>
          <ArrowUpRight className="w-5 h-5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>

        <div className="flex items-end justify-between mt-6 pt-4 border-t border-primary/10">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1 font-bold">From</p>
            <p className="text-2xl text-primary font-bold">{price}</p>
          </div>
          <button className="bg-primary text-white px-5 py-2 text-sm uppercase tracking-wide hover:bg-primary/90 transition-colors duration-300 ease-out font-bold">
            Book
          </button>
        </div>
      </div>
    </div>
  );
}
