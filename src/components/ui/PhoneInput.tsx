"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";

export interface CountryDialOption {
  code: string; // ISO-2
  name: string;
  dialCode: string; // e.g. "+94"
  flag: string;
}

export const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
  // Popular Sri Lanka & top inbound tourism countries first
  { code: "LK", name: "Sri Lanka", dialCode: "+94", flag: "🇱🇰" },
  { code: "GB", name: "United Kingdom", dialCode: "+44", flag: "🇬🇧" },
  { code: "IN", name: "India", dialCode: "+91", flag: "🇮🇳" },
  { code: "US", name: "United States", dialCode: "+1", flag: "🇺🇸" },
  { code: "DE", name: "Germany", dialCode: "+49", flag: "🇩🇪" },
  { code: "FR", name: "France", dialCode: "+33", flag: "🇫🇷" },
  { code: "AU", name: "Australia", dialCode: "+61", flag: "🇦🇺" },
  { code: "RU", name: "Russia", dialCode: "+7", flag: "🇷🇺" },
  { code: "CN", name: "China", dialCode: "+86", flag: "🇨🇳" },
  { code: "NL", name: "Netherlands", dialCode: "+31", flag: "🇳🇱" },
  { code: "CH", name: "Switzerland", dialCode: "+41", flag: "🇨🇭" },
  { code: "IT", name: "Italy", dialCode: "+39", flag: "🇮🇹" },
  { code: "ES", name: "Spain", dialCode: "+34", flag: "🇪🇸" },
  { code: "CA", name: "Canada", dialCode: "+1", flag: "🇨🇦" },
  { code: "SG", name: "Singapore", dialCode: "+65", flag: "🇸🇬" },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971", flag: "🇦🇪" },
  { code: "JP", name: "Japan", dialCode: "+81", flag: "🇯🇵" },
  { code: "KR", name: "South Korea", dialCode: "+82", flag: "🇰🇷" },
  { code: "MY", name: "Malaysia", dialCode: "+60", flag: "🇲🇾" },
  { code: "MV", name: "Maldives", dialCode: "+960", flag: "🇲🇻" },
  // Alphabetical rest of the world
  { code: "AF", name: "Afghanistan", dialCode: "+93", flag: "🇦🇫" },
  { code: "AL", name: "Albania", dialCode: "+355", flag: "🇦🇱" },
  { code: "DZ", name: "Algeria", dialCode: "+213", flag: "🇩🇿" },
  { code: "AD", name: "Andorra", dialCode: "+376", flag: "🇦🇩" },
  { code: "AO", name: "Angola", dialCode: "+244", flag: "🇦🇴" },
  { code: "AR", name: "Argentina", dialCode: "+54", flag: "🇦🇷" },
  { code: "AM", name: "Armenia", dialCode: "+374", flag: "🇦🇲" },
  { code: "AT", name: "Austria", dialCode: "+43", flag: "🇦🇹" },
  { code: "AZ", name: "Azerbaijan", dialCode: "+994", flag: "🇦🇿" },
  { code: "BH", name: "Bahrain", dialCode: "+973", flag: "🇧🇭" },
  { code: "BD", name: "Bangladesh", dialCode: "+880", flag: "🇧🇩" },
  { code: "BY", name: "Belarus", dialCode: "+375", flag: "🇧🇾" },
  { code: "BE", name: "Belgium", dialCode: "+32", flag: "🇧🇪" },
  { code: "BZ", name: "Belize", dialCode: "+501", flag: "🇧🇿" },
  { code: "BT", name: "Bhutan", dialCode: "+975", flag: "🇧🇹" },
  { code: "BO", name: "Bolivia", dialCode: "+591", flag: "🇧🇴" },
  { code: "BA", name: "Bosnia and Herzegovina", dialCode: "+387", flag: "🇧🇦" },
  { code: "BW", name: "Botswana", dialCode: "+267", flag: "🇧🇼" },
  { code: "BR", name: "Brazil", dialCode: "+55", flag: "🇧🇷" },
  { code: "BN", name: "Brunei", dialCode: "+673", flag: "🇧🇳" },
  { code: "BG", name: "Bulgaria", dialCode: "+359", flag: "🇧🇬" },
  { code: "KH", name: "Cambodia", dialCode: "+855", flag: "🇰🇭" },
  { code: "CM", name: "Cameroon", dialCode: "+237", flag: "🇨🇲" },
  { code: "CL", name: "Chile", dialCode: "+56", flag: "🇨🇱" },
  { code: "CO", name: "Colombia", dialCode: "+57", flag: "🇨🇴" },
  { code: "CR", name: "Costa Rica", dialCode: "+506", flag: "🇨🇷" },
  { code: "HR", name: "Croatia", dialCode: "+385", flag: "🇭🇷" },
  { code: "CU", name: "Cuba", dialCode: "+53", flag: "🇨🇺" },
  { code: "CY", name: "Cyprus", dialCode: "+357", flag: "🇨🇾" },
  { code: "CZ", name: "Czech Republic", dialCode: "+420", flag: "🇨🇿" },
  { code: "DK", name: "Denmark", dialCode: "+45", flag: "🇩🇰" },
  { code: "DO", name: "Dominican Republic", dialCode: "+1", flag: "🇩🇴" },
  { code: "EC", name: "Ecuador", dialCode: "+593", flag: "🇪🇨" },
  { code: "EG", name: "Egypt", dialCode: "+20", flag: "🇪🇬" },
  { code: "EE", name: "Estonia", dialCode: "+372", flag: "🇪🇪" },
  { code: "ET", name: "Ethiopia", dialCode: "+251", flag: "🇪🇹" },
  { code: "FJ", name: "Fiji", dialCode: "+679", flag: "🇫🇯" },
  { code: "FI", name: "Finland", dialCode: "+358", flag: "🇫🇮" },
  { code: "GE", name: "Georgia", dialCode: "+995", flag: "🇬🇪" },
  { code: "GH", name: "Ghana", dialCode: "+233", flag: "🇬🇭" },
  { code: "GR", name: "Greece", dialCode: "+30", flag: "🇬🇷" },
  { code: "GT", name: "Guatemala", dialCode: "+502", flag: "🇬🇹" },
  { code: "HK", name: "Hong Kong", dialCode: "+852", flag: "🇭🇰" },
  { code: "HU", name: "Hungary", dialCode: "+36", flag: "🇭🇺" },
  { code: "IS", name: "Iceland", dialCode: "+354", flag: "🇮🇸" },
  { code: "ID", name: "Indonesia", dialCode: "+62", flag: "🇮🇩" },
  { code: "IR", name: "Iran", dialCode: "+98", flag: "🇮🇷" },
  { code: "IQ", name: "Iraq", dialCode: "+964", flag: "🇮🇶" },
  { code: "IE", name: "Ireland", dialCode: "+353", flag: "🇮🇪" },
  { code: "IL", name: "Israel", dialCode: "+972", flag: "🇮🇱" },
  { code: "JM", name: "Jamaica", dialCode: "+1", flag: "🇯🇲" },
  { code: "JO", name: "Jordan", dialCode: "+962", flag: "🇯🇴" },
  { code: "KZ", name: "Kazakhstan", dialCode: "+7", flag: "🇰🇿" },
  { code: "KE", name: "Kenya", dialCode: "+254", flag: "🇰🇪" },
  { code: "KW", name: "Kuwait", dialCode: "+965", flag: "🇰🇼" },
  { code: "KG", name: "Kyrgyzstan", dialCode: "+996", flag: "🇰🇬" },
  { code: "LA", name: "Laos", dialCode: "+856", flag: "🇱🇦" },
  { code: "LV", name: "Latvia", dialCode: "+371", flag: "🇱🇻" },
  { code: "LB", name: "Lebanon", dialCode: "+961", flag: "🇱🇧" },
  { code: "LT", name: "Lithuania", dialCode: "+370", flag: "🇱🇹" },
  { code: "LU", name: "Luxembourg", dialCode: "+352", flag: "🇱🇺" },
  { code: "MO", name: "Macau", dialCode: "+853", flag: "🇲🇴" },
  { code: "MT", name: "Malta", dialCode: "+356", flag: "🇲🇹" },
  { code: "MU", name: "Mauritius", dialCode: "+230", flag: "🇲🇺" },
  { code: "MX", name: "Mexico", dialCode: "+52", flag: "🇲🇽" },
  { code: "MD", name: "Moldova", dialCode: "+373", flag: "🇲🇩" },
  { code: "MC", name: "Monaco", dialCode: "+377", flag: "🇲🇨" },
  { code: "MN", name: "Mongolia", dialCode: "+976", flag: "🇲🇳" },
  { code: "ME", name: "Montenegro", dialCode: "+382", flag: "🇲🇪" },
  { code: "MA", name: "Morocco", dialCode: "+212", flag: "🇲🇦" },
  { code: "MM", name: "Myanmar", dialCode: "+95", flag: "🇲🇲" },
  { code: "NA", name: "Namibia", dialCode: "+264", flag: "🇳🇦" },
  { code: "NP", name: "Nepal", dialCode: "+977", flag: "🇳🇵" },
  { code: "NZ", name: "New Zealand", dialCode: "+64", flag: "🇳🇿" },
  { code: "NG", name: "Nigeria", dialCode: "+234", flag: "🇳🇬" },
  { code: "NO", name: "Norway", dialCode: "+47", flag: "🇳🇴" },
  { code: "OM", name: "Oman", dialCode: "+968", flag: "🇴🇲" },
  { code: "PK", name: "Pakistan", dialCode: "+92", flag: "🇵🇰" },
  { code: "PA", name: "Panama", dialCode: "+507", flag: "🇵🇦" },
  { code: "PE", name: "Peru", dialCode: "+51", flag: "🇵🇪" },
  { code: "PH", name: "Philippines", dialCode: "+63", flag: "🇵🇭" },
  { code: "PL", name: "Poland", dialCode: "+48", flag: "🇵🇱" },
  { code: "PT", name: "Portugal", dialCode: "+351", flag: "🇵🇹" },
  { code: "QA", name: "Qatar", dialCode: "+974", flag: "🇶🇦" },
  { code: "RO", name: "Romania", dialCode: "+40", flag: "🇷🇴" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966", flag: "🇸🇦" },
  { code: "RS", name: "Serbia", dialCode: "+381", flag: "🇷🇸" },
  { code: "SC", name: "Seychelles", dialCode: "+248", flag: "🇸🇨" },
  { code: "SK", name: "Slovakia", dialCode: "+421", flag: "🇸🇰" },
  { code: "SI", name: "Slovenia", dialCode: "+386", flag: "🇸🇮" },
  { code: "ZA", name: "South Africa", dialCode: "+27", flag: "🇿🇦" },
  { code: "SE", name: "Sweden", dialCode: "+46", flag: "🇸🇪" },
  { code: "TW", name: "Taiwan", dialCode: "+886", flag: "🇹🇼" },
  { code: "TZ", name: "Tanzania", dialCode: "+255", flag: "🇹🇿" },
  { code: "TH", name: "Thailand", dialCode: "+66", flag: "🇹🇭" },
  { code: "TN", name: "Tunisia", dialCode: "+216", flag: "🇹🇳" },
  { code: "TR", name: "Turkey", dialCode: "+90", flag: "🇹🇷" },
  { code: "UG", name: "Uganda", dialCode: "+256", flag: "🇺🇬" },
  { code: "UA", name: "Ukraine", dialCode: "+380", flag: "🇺🇦" },
  { code: "UY", name: "Uruguay", dialCode: "+598", flag: "🇺🇾" },
  { code: "UZ", name: "Uzbekistan", dialCode: "+998", flag: "🇺🇿" },
  { code: "VE", name: "Venezuela", dialCode: "+58", flag: "🇻🇪" },
  { code: "VN", name: "Vietnam", dialCode: "+84", flag: "🇻🇳" },
  { code: "ZW", name: "Zimbabwe", dialCode: "+263", flag: "🇿🇼" },
];

// Longest dial code first so "+971" matches before "+97" or "+9"
const DIAL_CODES_BY_LENGTH = [...COUNTRY_DIAL_OPTIONS].sort(
  (a, b) => b.dialCode.length - a.dialCode.length
);

export function detectCountryFromPhone(raw: string): {
  country: CountryDialOption | null;
  localNumber: string;
} {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { country: null, localNumber: "" };
  const normalized = trimmed.startsWith("00") ? `+${trimmed.slice(2)}` : trimmed;
  if (normalized.startsWith("+")) {
    for (const option of DIAL_CODES_BY_LENGTH) {
      if (normalized.startsWith(option.dialCode)) {
        const rest = normalized.slice(option.dialCode.length).replace(/^\s+/, "");
        return { country: option, localNumber: rest };
      }
    }
  }
  return { country: null, localNumber: trimmed };
}

interface PhoneInputProps {
  value: string;
  onChange: (fullPhone: string) => void;
  onCountryDetected?: (country: CountryDialOption) => void;
  defaultCountryCode?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  inputClassName?: string;
  buttonClassName?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

function CountryFlag({ code, name }: { code: string; name: string }) {
  const iso = code.toLowerCase();
  return (
    <img
      src={`https://flagcdn.com/w40/${iso}.png`}
      srcSet={`https://flagcdn.com/w80/${iso}.png 2x`}
      alt={name}
      width={20}
      height={15}
      loading="lazy"
      className="w-5 h-[14px] object-cover rounded-[2px] border border-black/10 shrink-0"
    />
  );
}

export function PhoneInput({
  value,
  onChange,
  onCountryDetected,
  defaultCountryCode = "LK",
  id,
  name,
  placeholder = "77 123 4567",
  required,
  disabled,
  invalid,
  className = "",
  inputClassName = "",
  buttonClassName = "",
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: PhoneInputProps) {
  const defaultCountry = useMemo(
    () => COUNTRY_DIAL_OPTIONS.find((c) => c.code === defaultCountryCode) || COUNTRY_DIAL_OPTIONS[0],
    [defaultCountryCode]
  );

  const parsed = useMemo(() => detectCountryFromPhone(value), [value]);
  const [selectedCountry, setSelectedCountry] = useState<CountryDialOption>(
    parsed.country || defaultCountry
  );
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const hasNotifiedOnceRef = useRef(false);

  // Sync country if external value changes to a different dial code
  useEffect(() => {
    if (parsed.country && parsed.country.code !== selectedCountry.code) {
      // Only override if dialCode itself differs (so US/CA "+1" selection isn't overwritten)
      if (parsed.country.dialCode !== selectedCountry.dialCode) {
        setSelectedCountry(parsed.country);
      }
    }
  }, [parsed.country, selectedCountry.code, selectedCountry.dialCode]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Focus search input when opening dropdown
  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setSearch("");
    }
  }, [open]);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_DIAL_OPTIONS;
    return COUNTRY_DIAL_OPTIONS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.dialCode.replace("+", "").includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [search]);

  const localValue = parsed.country
    ? parsed.localNumber
    : value.startsWith(selectedCountry.dialCode)
      ? value.slice(selectedCountry.dialCode.length).trimStart()
      : value;

  const emitCountryIfNeeded = (country: CountryDialOption, hasDigits: boolean) => {
    if (!onCountryDetected) return;
    if (hasDigits) {
      hasNotifiedOnceRef.current = true;
      onCountryDetected(country);
    }
  };

  const handleSelectCountry = (country: CountryDialOption) => {
    setSelectedCountry(country);
    setOpen(false);
    const cleanedLocal = localValue.trim();
    if (cleanedLocal) {
      onChange(`${country.dialCode} ${cleanedLocal}`);
    } else {
      onChange("");
    }
    // Always notify on explicit country pick so nationality/country can autofill
    if (onCountryDetected) {
      hasNotifiedOnceRef.current = true;
      onCountryDetected(country);
    }
  };

  const handleLocalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawInput = e.target.value;

    // If user pastes a full international number like "+44 7700 900123", auto-switch country
    if (rawInput.trim().startsWith("+") || rawInput.trim().startsWith("00")) {
      const detected = detectCountryFromPhone(rawInput);
      if (detected.country) {
        setSelectedCountry(detected.country);
        const formatted = detected.localNumber
          ? `${detected.country.dialCode} ${detected.localNumber}`
          : detected.country.dialCode;
        onChange(formatted);
        emitCountryIfNeeded(detected.country, /\d/.test(detected.localNumber));
        return;
      }
    }

    const stripped = rawInput.replace(/[^\d\s\-()]/g, "");
    if (!stripped.trim()) {
      onChange("");
      return;
    }

    onChange(`${selectedCountry.dialCode} ${stripped.trimStart()}`);
    if (!hasNotifiedOnceRef.current && /\d/.test(stripped)) {
      emitCountryIfNeeded(selectedCountry, true);
    }
  };

  return (
    <div ref={containerRef} className={`relative flex items-stretch ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Select country code (current: ${selectedCountry.name} ${selectedCountry.dialCode})`}
        aria-expanded={open}
        className={`flex items-center gap-1.5 px-3 shrink-0 rounded-l-[var(--radius-control)] border border-r-0 border-slate-200 bg-slate-100/80 hover:bg-slate-100 text-xs font-bold text-slate-800 transition-colors focus:outline-none focus:border-[#051f36]/40 disabled:opacity-50 ${
          invalid ? "border-red-400" : ""
        } ${buttonClassName}`}
      >
        <CountryFlag code={selectedCountry.code} name={selectedCountry.name} />
        <span>{selectedCountry.dialCode}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      <input
        id={id}
        name={name}
        type="tel"
        autoComplete="tel-national"
        required={required}
        disabled={disabled}
        value={localValue}
        onChange={handleLocalChange}
        placeholder={placeholder}
        aria-invalid={ariaInvalid ?? invalid}
        aria-describedby={ariaDescribedBy}
        className={`flex-1 min-w-0 h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-r-[var(--radius-control)] px-3.5 text-xs font-bold text-slate-900 focus:outline-none transition-all ${
          invalid ? "border-red-400 bg-red-50/30" : ""
        } ${inputClassName}`}
      />

      {open && (
        <div
          className="absolute left-0 top-full mt-1.5 z-50 w-72 max-w-[90vw] rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden"
          role="listbox"
        >
          <div className="p-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50/70">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country or code (+44, UK)..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {filteredCountries.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                No matching countries
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.code === selectedCountry.code;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectCountry(country)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50 ${
                      isSelected ? "bg-[#051f36]/5 font-bold text-[#051f36]" : "text-slate-700"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CountryFlag code={country.code} name={country.name} />
                      <span className="truncate">{country.name}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                      {country.dialCode}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
