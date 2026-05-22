import { Globe, Calendar, Users, Search } from 'lucide-react';
import Link from 'next/link';

export function SearchBar() {
  return (
    <div
      className="bg-white rounded-full px-8 py-6 flex items-center gap-8 relative z-20"
      style={{
        boxShadow: '0 20px 50px rgba(5, 31, 54, 0.12), 0 8px 20px rgba(5, 31, 54, 0.05)',
        border: '1px solid rgba(5, 31, 54, 0.05)'
      }}
    >
      {/* Location */}
      <div className="flex items-center gap-4 flex-1 text-left">
        <Globe className="w-6 h-6" style={{ color: '#051f36' }} />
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
        <Calendar className="w-6 h-6" style={{ color: '#051f36' }} />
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
        <Users className="w-6 h-6" style={{ color: '#051f36' }} />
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
        className="text-white px-10 h-14 rounded-full flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] flex-shrink-0"
        style={{
          backgroundColor: '#051f36',
          boxShadow: '0 8px 20px rgba(5, 31, 54, 0.3)'
        }}
      >
        <Search className="w-5 h-5" />
        <span className="font-semibold uppercase tracking-wide text-sm">Search</span>
      </Link>
    </div>
  );
}
