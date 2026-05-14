import { Globe, Calendar, Users, Search } from 'lucide-react';
import Link from 'next/link';

export function SearchBar() {
  return (
    <div
      className="bg-white rounded-full px-8 py-6 flex items-center gap-8"
      style={{
        boxShadow: '0 12px 32px rgba(10, 25, 47, 0.12), 0 4px 12px rgba(10, 25, 47, 0.06)'
      }}
    >
      {/* ... (rest of search bar) */}
      {/* Location */}
      <div className="flex items-center gap-4 flex-1 text-left">
        <Globe className="w-6 h-6 text-primary" />
        <div>
          <label className="block text-xs uppercase tracking-wide text-muted-foreground mb-1">Location</label>
          <input
            type="text"
            placeholder="Search tour packages..."
            className="bg-transparent outline-none text-foreground placeholder:text-muted-foreground w-full"
          />
        </div>
      </div>

      {/* Divider */}
      <div className="h-12 w-[1px] bg-border hidden md:block" />

      {/* When */}
      <div className="flex items-center gap-4 flex-1 text-left hidden md:flex">
        <Calendar className="w-6 h-6 text-primary" />
        <div>
          <label className="block text-xs uppercase tracking-wide text-muted-foreground mb-1">When</label>
          <input
            type="text"
            placeholder="Dates"
            className="bg-transparent outline-none text-foreground placeholder:text-muted-foreground w-full"
          />
        </div>
      </div>

      {/* Divider */}
      <div className="h-12 w-[1px] bg-border hidden md:block" />

      {/* Travelers */}
      <div className="flex items-center gap-4 flex-1 text-left hidden md:flex">
        <Users className="w-6 h-6 text-primary" />
        <div>
          <label className="block text-xs uppercase tracking-wide text-muted-foreground mb-1">Travelers</label>
          <input
            type="text"
            placeholder="2 adt"
            className="bg-transparent outline-none text-foreground placeholder:text-muted-foreground w-full"
          />
        </div>
      </div>

      {/* Search Button */}
      <Link
        href="/packages"
        className="bg-primary hover:bg-primary/90 text-white px-10 py-4 rounded-full flex items-center gap-2 transition-colors"
        style={{
          boxShadow: '0 4px 12px rgba(10, 25, 47, 0.3)'
        }}
      >
        <Search className="w-5 h-5" />
        <span className="font-semibold uppercase tracking-wide text-sm">Search</span>
      </Link>
    </div>
  );
}
