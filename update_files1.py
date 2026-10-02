import re

def process_file(path, replacements):
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    for pattern, repl in replacements:
        content = re.sub(pattern, repl, content)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)

# 1. SearchBar.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\SearchBar.tsx",
    [
        (r'className="bg-white ', r'className="bg-card '),
        (r'className="w-6 h-6" style={{ color: \'#051f36\' }}', r'className="w-6 h-6 text-primary"'),
        (r'className="text-white ', r'className="text-primary-foreground bg-primary '),
        (r'          backgroundColor: \'#051f36\',\n', r'')
    ]
)

# 2. TransportSection.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\TransportSection.tsx",
    [
        (r'text-\[#051f36\]', r'text-primary'),
        (r'bg-\[#051f36\]', r'bg-primary'),
        (r'hover:bg-\[#0a2e4c\]', r'hover:bg-secondary'),
        (r'bg-slate-50', r'bg-input'),
        (r'border-slate-200', r'border-border'),
        (r'text-slate-900', r'text-foreground'),
        (r'text-slate-950', r'text-foreground'),
        (r'placeholder:text-slate-400', r'placeholder:text-muted-foreground'),
        (r'className="bg-white rounded-3xl', r'className="bg-card rounded-3xl'),
        (r'focus:bg-white', r'focus:bg-input')
    ]
)

# 3. TestimonialCard.tsx
process_file(
    r"c:\Users\LENOVO\Desktop\TravelReadyTours\tour-ceylon-client\src\components\home\TestimonialCard.tsx",
    [
        (r'className="bg-white ', r'className="bg-card '),
        (r'text-white', r'text-primary-foreground'),
        (r'linear-gradient\(135deg, #1e3a8a 0%, #0A192F 100%\)', r'linear-gradient(135deg, var(--navy-medium) 0%, var(--navy-dark) 100%)')
    ]
)

print("Files 1-3 processed successfully.")
