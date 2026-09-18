// @ts-nocheck
"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDebounce } from 'use-debounce';
import { MapPin, Loader2, X } from 'lucide-react';
import { cn } from "@/components/ui/utils";

interface Location {
  name: string;
  lat: number;
  lng: number;
}

interface TransportLocationAutocompleteProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onLocationSelect: (location: Location | null) => void;
  className?: string;
  label?: string;
  icon?: React.ReactNode;
}

export default function TransportLocationAutocomplete({
  placeholder,
  value,
  onChange,
  onLocationSelect,
  className,
  label,
  icon
}: TransportLocationAutocompleteProps) {
  const [inputValue, setInputValue] = useState(value);
  const [debouncedValue] = useDebounce(inputValue, 300);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionToken, setSessionToken] = useState<google.maps.places.AutocompleteSessionToken | null>(null);
  
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync internal state with prop value (e.g. for clearing)
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Initialize services and session token
  useEffect(() => {
    if (typeof window !== 'undefined' && window.google && !autocompleteService.current) {
      autocompleteService.current = new google.maps.places.AutocompleteService();
      // Dummy element for PlacesService as it requires a map or a div
      const dummyDiv = document.createElement('div');
      placesService.current = new google.maps.places.PlacesService(dummyDiv);
    }
    
    if (!sessionToken && typeof window !== 'undefined' && window.google) {
      setSessionToken(new google.maps.places.AutocompleteSessionToken());
    }
  }, [sessionToken]);

  // Handle searching
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!debouncedValue || debouncedValue.length < 3 || !autocompleteService.current) {
        setSuggestions([]);
        return;
      }

      setIsLoading(true);
      try {
        const request: google.maps.places.AutocompletionRequest = {
          input: debouncedValue,
          componentRestrictions: { country: "lk" },
          sessionToken: sessionToken || undefined,
        };

        autocompleteService.current.getPlacePredictions(request, (predictions, status) => {
          if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
            setSuggestions(predictions);
          } else {
            setSuggestions([]);
          }
          setIsLoading(false);
        });
      } catch (error) {
        console.error("Error fetching predictions:", error);
        setIsLoading(false);
      }
    };

    fetchSuggestions();
  }, [debouncedValue, sessionToken]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setInputValue(newVal);
    onChange(newVal);
    setIsOpen(true);
    
    // Create new session token if starting a new search
    if (!newVal) {
      setSessionToken(new google.maps.places.AutocompleteSessionToken());
      onLocationSelect(null);
    }
  };

  const handleSelectSuggestion = (prediction: google.maps.places.AutocompletePrediction) => {
    setInputValue(prediction.description);
    onChange(prediction.description);
    setIsOpen(false);
    setIsLoading(true);

    if (placesService.current) {
      placesService.current.getDetails(
        {
          placeId: prediction.place_id,
          fields: ['geometry', 'formatted_address', 'name'],
          sessionToken: sessionToken || undefined,
        },
        (place, status) => {
          setIsLoading(false);
          if (status === google.maps.places.PlacesServiceStatus.OK && place?.geometry?.location) {
            onLocationSelect({
              name: place.formatted_address || prediction.description,
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng(),
            });
            // Reset session token after successful selection
            setSessionToken(new google.maps.places.AutocompleteSessionToken());
          }
        }
      );
    }
  };

  const handleClear = () => {
    setInputValue("");
    onChange("");
    onLocationSelect(null);
    setSuggestions([]);
    setIsOpen(false);
    setSessionToken(new google.maps.places.AutocompleteSessionToken());
  };

  return (
    <div className={cn("relative space-y-1.5", className)} ref={containerRef}>
      {label && (
        <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
          {icon} {label}
        </label>
      )}
      <div className="relative">
        <input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => {
            if (inputValue.length >= 3) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full h-14 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-2xl px-5 text-sm font-bold text-slate-900 focus:outline-none transition-all placeholder:text-slate-400"
        />
        
        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {isLoading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
          {inputValue && (
            <button
              type="button"
              onClick={handleClear}
              className="text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Suggestions Dropdown */}
        {isOpen && (suggestions.length > 0) && (
          <div className="absolute z-50 top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {suggestions.map((prediction) => (
              <button
                key={prediction.place_id}
                type="button"
                onClick={() => handleSelectSuggestion(prediction)}
                className="w-full text-left p-3 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 transition-colors flex items-start gap-3"
              >
                <MapPin className="w-4 h-4 text-[#051f36] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">{prediction.structured_formatting.main_text}</div>
                  <div className="text-[10px] text-slate-400 font-medium">{prediction.structured_formatting.secondary_text}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
