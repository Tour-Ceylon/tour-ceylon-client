"use client";

import { useState } from 'react';
import { MapPin, Calendar as CalendarIcon, Users, Search, Briefcase } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function TransportSection() {
  const router = useRouter();
  
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup || !destination) return;
    
    const params = new URLSearchParams();
    params.set('tab', 'Transport');
    params.set('pickup', pickup);
    params.set('destination', destination);
    if (date) params.set('date', date);
    if (time) params.set('time', time);
    params.set('passengers', passengers.toString());
    params.set('luggage', luggage.toString());

    router.push(`/browse?${params.toString()}`);
  };

  return (
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.2em] text-[#051f36] mb-3 font-black">Getting Around</p>
          <h2 className="text-[#051f36] mb-3 font-black" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Private Transfers
          </h2>
          <p className="text-slate-600 font-medium text-sm max-w-2xl mx-auto">
            Book reliable, comfortable private vehicles with trusted local drivers for your journey across Sri Lanka.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#051f36]/10 shadow-xl p-6 md:p-8">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Pickup Location */}
              <div className="relative space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#051f36]" /> Pickup Location
                </label>
                <input
                  type="text"
                  required
                  placeholder="E.g. Airport, Colombo City..."
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  className="w-full h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-4 text-sm font-bold text-slate-900 focus:outline-none transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Destination Location */}
              <div className="relative space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#051f36]" /> Destination Location
                </label>
                <input
                  type="text"
                  required
                  placeholder="E.g. Hotel name, Kandy Fort..."
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-4 text-sm font-bold text-slate-900 focus:outline-none transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Travel Date & Time */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-[#051f36]" /> Date & Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    className="h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-2 text-[11px] font-bold text-slate-950 focus:outline-none transition-all"
                  />
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-2 text-[11px] font-bold text-slate-950 focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Passengers & Luggage */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#051f36]" /> Pax & Bags
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={passengers}
                    onChange={(e) => setPassengers(Number(e.target.value))}
                    className="h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-3 text-xs font-bold text-slate-950 focus:outline-none transition-all"
                  />
                  <input
                    type="number"
                    min="0"
                    max="15"
                    value={luggage}
                    onChange={(e) => setLuggage(Number(e.target.value))}
                    className="h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-3 text-xs font-bold text-slate-950 focus:outline-none transition-all"
                  />
                </div>
              </div>

            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                className="h-14 px-10 bg-[#051f36] hover:bg-[#0a2e4c] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-[#051f36]/20 transition-all flex items-center justify-center gap-2 w-full md:w-auto"
              >
                <Search className="w-4 h-4" />
                Search Transfers
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
