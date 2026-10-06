import re

def process_file(path, replacements):
    try:
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        for pattern, repl in replacements:
            content = re.sub(pattern, repl, content)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
    except FileNotFoundError:
        pass

base = r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src"

# 1. HomePage radial gradient
process_file(base + r"\components\pages\HomePage.tsx", [
    (r'#ffffff\n\s*`', r'var(--background)\n        `')
])

# 2. SiteShell.tsx remove mt-20
process_file(base + r"\components\SiteShell.tsx", [
    (r'<footer className="bg-primary border-t-0 pt-20 pb-10 mt-20">', r'<footer className="bg-primary border-t-0 pt-20 pb-10">')
])

# 3. PackagesSection
process_file(base + r"\components\home\PackagesSection.tsx", [
    (r'className="py-20 px-8 bg-transparent"', r'className="py-20 px-8 bg-background"'),
    (r'text-xs uppercase tracking-\[0.2em\] text-muted-foreground', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'text-foreground text-sm max-w-2xl', r'text-muted-foreground text-sm max-w-2xl'), # subtitle to muted
    (r'bg-gray-50', r'bg-card')
])

# 4. TransportSection
process_file(base + r"\components\home\TransportSection.tsx", [
    (r'className="py-20 px-8 bg-background"', r'className="py-20 px-8 bg-secondary"'),
    (r'text-xs uppercase tracking-\[0.2em\] text-primary', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'<h2 className="text-primary', r'<h2 className="text-secondary-foreground'),
    (r'text-slate-600', r'text-secondary-foreground/80'),
    (r'text-slate-500', r'text-muted-foreground')
])

# 5. WhyChooseUs
process_file(base + r"\components\home\WhyChooseUs.tsx", [
    (r'text-xs uppercase tracking-\[0.2em\] text-primary/60', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'bg-card text-primary px-10 py-4', r'bg-primary text-primary-foreground px-10 py-4')
])

# 6. SafariShowcase (Wrap in card)
process_file(base + r"\components\home\SafariShowcase.tsx", [
    (r'className="col-span-1 lg:col-span-5 text-left"', r'className="col-span-1 lg:col-span-5 text-left bg-card p-8 sm:p-10 rounded-[2rem] shadow-xl border border-border"')
])

# 7. Hero
process_file(base + r"\components\home\Hero.tsx", [
    (r'text-slate-500', r'text-muted-foreground')
])

# 8. ExperiencesCards
process_file(base + r"\components\home\ExperiencesCards.tsx", [
    (r'text-xs uppercase tracking-\[0.2em\] text-muted-foreground', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'text-foreground text-sm max-w-2xl', r'text-muted-foreground text-sm max-w-2xl'), # subtitle
    (r'bg-gray-50', r'bg-card')
])

# 9. StaysSection
process_file(base + r"\components\home\StaysSection.tsx", [
    (r'text-xs uppercase tracking-\[0.2em\] text-muted-foreground', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'text-foreground text-sm max-w-2xl', r'text-muted-foreground text-sm max-w-2xl'), # subtitle
    (r'bg-gray-50', r'bg-card')
])

# 10. Testimonials
process_file(base + r"\components\home\Testimonials.tsx", [
    (r'text-xs uppercase tracking-\[0.2em\] text-muted-foreground', r'text-xs uppercase tracking-[0.2em] text-accent'),
    (r'text-foreground text-sm max-w-2xl', r'text-muted-foreground text-sm max-w-2xl') # subtitle
])

print("Updates applied.")
