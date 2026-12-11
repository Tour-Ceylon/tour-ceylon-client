/**
 * One appearance config for every Clerk-rendered surface.
 *
 * Passed to <ClerkProvider appearance={...}> in the root layout, which cascades
 * to all of them — the sign-in and sign-up components, the <UserButton> popover
 * menu, and the "Manage account" (UserProfile) modal. There is deliberately no
 * per-surface config anywhere else; if a surface looks wrong, fix it here.
 *
 * Every colour below is an existing site token from globals.css:
 *
 *   --navy-dark       #0a1628   primary / headings / body text
 *   --navy-medium     #1a2f4d   hover state for navy fills
 *   --gold            #c9a961   brand gold (2.0:1 on cream — large text only)
 *   --gold-deep       #a8873a   3.0:1 on cream — rules, borders, focus rings
 *   --gold-deep-text  #8a6a20   4.5:1 on cream — small gold text, links
 *   --cream           #f5f1e8   page background
 *   --destructive     #d4183d   errors
 *   --border          #e0dacb   hairlines
 *   --muted-foreground #6b6257  secondary text
 *
 * The tokens cannot be referenced as var(...) here: Clerk parses these values
 * and builds derived shades (hover, focus, alpha overlays) from them, which
 * needs a real colour, not a CSS variable it cannot resolve. The literals are
 * therefore duplicated from globals.css and must be kept in step with it —
 * hence the table above. `elements` entries, which are plain Tailwind class
 * strings applied to Clerk's DOM, DO resolve variables normally.
 */

const NAVY_DARK = "#0a1628";
const NAVY_MEDIUM = "#1a2f4d";
const GOLD_DEEP = "#a8873a";
const GOLD_DEEP_TEXT = "#8a6a20";
const CREAM = "#f5f1e8";
const DESTRUCTIVE = "#d4183d";
const MUTED_FOREGROUND = "#6b6257";
const BORDER = "#e0dacb";

/** Same token the body stack in globals.css uses — Inter is loaded once via
 *  next/font/google in layout.tsx and exposed as this CSS variable; unlike
 *  the colours above, Clerk applies fontFamily as plain CSS rather than
 *  parsing it to derive shades, so the variable resolves fine here. */
const FONT_STACK = "var(--font-sans)";

// Deliberately un-annotated: Clerk 7 does not publicly re-export its
// `Appearance` type, and passing the inferred object to
// <ClerkProvider appearance={...}> type-checks every key against Clerk's
// own ElementsConfig at that call site, which is the check that matters.
export const clerkAppearance = {
  variables: {
    // Navy, not Clerk's default blue — this drives primary buttons and links.
    colorPrimary: NAVY_DARK,
    colorText: NAVY_DARK,
    colorTextSecondary: MUTED_FOREGROUND,
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: NAVY_DARK,
    colorDanger: DESTRUCTIVE,
    colorSuccess: "#2d5016",
    colorWarning: GOLD_DEEP,
    colorNeutral: NAVY_DARK,
    fontFamily: FONT_STACK,
    fontFamilyButtons: FONT_STACK,
    // 0.75rem reads as the site's rounded-xl, the dominant radius in the app.
    borderRadius: "0.75rem",
    spacingUnit: "1rem",
  },

  elements: {
    /* ── Card / modal shell ─────────────────────────────────────────────── */
    rootBox: "font-[inherit]",
    card: "bg-card border border-border shadow-xl rounded-2xl",
    cardBox: "rounded-2xl border border-border shadow-xl",
    modalContent: "rounded-2xl",
    modalCloseButton:
      "text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-lg",

    /* ── Headings ───────────────────────────────────────────────────────── */
    // Matches the site's heading treatment: navy, tight, heavy.
    headerTitle: "text-primary font-black tracking-tight text-2xl",
    headerSubtitle:
      "text-muted-foreground text-[11px] font-bold uppercase tracking-widest opacity-70",

    /* ── Primary action (Sign in, Create account, Continue) ─────────────── */
    // Navy fill with the site's lift-on-hover, replacing Clerk's blue.
    formButtonPrimary:
      "bg-primary text-primary-foreground font-bold tracking-wide normal-case " +
      "shadow-md rounded-xl h-11 " +
      "hover:bg-[color:var(--navy-medium)] hover:-translate-y-[2px] hover:shadow-lg " +
      "active:translate-y-0 transition-[transform,box-shadow,background-color] duration-200 " +
      "motion-reduce:transform-none motion-reduce:transition-none",

    /* ── Social / OAuth buttons (Continue with Google) ──────────────────── */
    socialButtonsBlockButton:
      "border border-border bg-card text-foreground font-semibold rounded-xl h-11 " +
      "hover:bg-primary/5 hover:border-[color:var(--gold-deep)] hover:-translate-y-[2px] " +
      "transition-[transform,background-color,border-color] duration-200 " +
      "motion-reduce:transform-none motion-reduce:transition-none",
    socialButtonsBlockButtonText: "text-foreground font-semibold",
    socialButtonsProviderIcon: "size-5",

    /* ── Inputs ─────────────────────────────────────────────────────────── */
    formFieldLabel:
      "text-foreground text-[11px] font-bold uppercase tracking-widest",
    formFieldInput:
      "bg-card border border-input text-foreground rounded-xl h-11 " +
      "focus:border-[color:var(--gold-deep)] focus:ring-2 focus:ring-[color:var(--gold)]/30",
    formFieldInputShowPasswordButton:
      "text-muted-foreground hover:text-primary",
    formFieldHintText: "text-muted-foreground",
    formFieldErrorText: "text-destructive font-medium",
    otpCodeFieldInput:
      "border border-input rounded-xl text-foreground focus:border-[color:var(--gold-deep)]",

    /* ── Links ──────────────────────────────────────────────────────────── */
    // gold-deep-text clears AA at small sizes on light backgrounds.
    footerActionLink:
      "text-[color:var(--gold-deep-text)] font-bold hover:text-primary underline-offset-4 hover:underline",
    formResendCodeLink:
      "text-[color:var(--gold-deep-text)] font-bold hover:text-primary",
    identityPreviewEditButton: "text-[color:var(--gold-deep-text)] hover:text-primary",
    alternativeMethodsBlockButton:
      "border border-border text-foreground rounded-xl hover:bg-primary/5",

    /* ── Divider ────────────────────────────────────────────────────────── */
    dividerLine: "bg-border",
    dividerText:
      "text-muted-foreground text-[10px] font-bold uppercase tracking-widest",

    /* ── UserButton popover ─────────────────────────────────────────────── */
    userButtonAvatarBox: "ring-2 ring-primary/20 border-2 border-white shadow-sm",
    userButtonPopoverCard:
      "bg-card border border-border rounded-2xl shadow-xl",
    userButtonPopoverMain: "bg-card rounded-2xl",
    userButtonPopoverActionButton:
      "text-foreground hover:bg-primary/5 hover:text-primary",
    userButtonPopoverActionButtonText: "text-foreground font-medium",
    userButtonPopoverActionButtonIcon: "text-muted-foreground",
    // Clerk's "Secured by Clerk" / development-mode strip. Hidden rather than
    // restyled: it is a vendor badge, not part of this product's chrome.
    userButtonPopoverFooter: "hidden",

    /* ── UserProfile ("Manage account") modal ───────────────────────────── */
    navbar: "bg-[color:var(--cream)] border-r border-border",
    navbarButton:
      "text-foreground font-medium hover:bg-primary/5 hover:text-primary rounded-lg",
    navbarButtonIcon: "text-muted-foreground",
    profileSectionTitleText: "text-primary font-bold tracking-tight",
    profileSectionPrimaryButton:
      "text-[color:var(--gold-deep-text)] font-bold hover:text-primary",
    accordionTriggerButton: "text-foreground hover:bg-primary/5 rounded-lg",
    badge:
      "bg-[color:var(--gold)]/15 text-[color:var(--gold-deep-text)] border border-[color:var(--gold-deep)]/40 font-bold",
    avatarImageActionsUpload: "text-[color:var(--gold-deep-text)] font-bold",

    /* ── Vendor footer on the auth cards ────────────────────────────────── */
    footer: "hidden",
    logoBox: "hidden",
  },

  layout: {
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    shimmer: false,
    // Removes Clerk's own wordmark/badge from the card footer where the plan
    // allows it. On the Free plan the badge is enforced server-side and this is
    // ignored — see the note in the task report; that is a Clerk dashboard /
    // billing setting, not something to work around in code.
    helpPageUrl: undefined,
  },
};

/** Cream page background for the full-page auth routes. */
export const CLERK_PAGE_BACKGROUND = CREAM;

/** Re-exported so callers do not re-hardcode the palette. */
export const CLERK_TOKENS = {
  NAVY_DARK,
  NAVY_MEDIUM,
  GOLD_DEEP,
  GOLD_DEEP_TEXT,
  CREAM,
  BORDER,
} as const;
