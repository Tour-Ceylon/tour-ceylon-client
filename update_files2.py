import re

def process_file(path, replacements):
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    for pattern, repl in replacements:
        content = re.sub(pattern, repl, content)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

# 4. InteractiveHeroBackground.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\InteractiveHeroBackground.tsx",
    [
        (r'bg-white', r'bg-background'),
        (r'rgba\(5, 31, 54, ', r'rgba(10, 22, 40, '),
        (r'transparent 0%, white 100%', r'transparent 0%, var(--background) 100%')
    ]
)

# 5. WhyChooseUs.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\WhyChooseUs.tsx",
    [
        (r'bg-white', r'bg-card'),
        (r'hover:text-white', r'hover:text-primary-foreground')
    ]
)

# 6. StaysSection.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\StaysSection.tsx",
    [
        (r'bg-white', r'bg-card'),
        (r'text-white', r'text-primary-foreground')
    ]
)

# 7. PackageCarousel.tsx
# Only replace bg-white on line 53, keep text-white as they overlay black gradients
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\PackageCarousel.tsx",
    [
        (r'className="bg-white rounded-xl', r'className="bg-card rounded-xl')
    ]
)

print("Files 4-7 processed successfully.")
