import { LucideIcon } from 'lucide-react';
import Link from 'next/link';

interface CategoryCardProps {
  icon: LucideIcon;
  label: string;
  href: string;
}

export function CategoryCard({ icon: Icon, label, href }: CategoryCardProps) {
  return (
    <Link href={href} className="group relative bg-white p-12 flex flex-col items-center gap-6 cursor-pointer border-r border-primary/10 last:border-r-0 hover:bg-primary/[0.02] transition-colors">
      <Icon className="w-12 h-12 text-primary group-hover:scale-110 transition-transform" />
      <span className="text-sm uppercase tracking-[0.15em] text-foreground font-bold">{label}</span>

      {/* Hover indicator */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary scale-x-0 group-hover:scale-x-100 transition-transform origin-left" />
    </Link>
  );
}
