import { LucideIcon } from 'lucide-react';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export function FeatureCard({ icon: Icon, title, description }: FeatureCardProps) {
  return (
    <div className="group text-left">
      <div className="mb-6">
        <Icon className="w-16 h-16 text-primary group-hover:scale-110 transition-transform" strokeWidth={1} />
      </div>
      <h3 className="text-primary text-xl mb-4 font-bold">{title}</h3>
      <p className="text-foreground text-sm leading-relaxed">{description}</p>

      {/* Decorative line */}
      <div className="mt-6 h-[1px] w-16 bg-primary/20 group-hover:w-24 transition-all" />
    </div>
  );
}
