// The landing page's one secondary button look, worn by every "Explore …"
// button (Explore Marketplace, Explore Community, Explore Projects): A01
// secondary with no fill, Figma 18714:24911's two gradient strokes (1.5 px,
// inside), drawn in DS colours (the Figma's 2 px glass blur is dropped: the
// DS has no blur). The strokes are a 1.5 px ring masked out of a pseudo-element
// laid over the button's transparent border. Use it with
// buttonVariants({ hierarchy: "secondary", size }) — one style, so the page
// never shows two kinds of secondary button.
export const LANDING_SECONDARY =
  "relative rounded-full border-transparent bg-transparent text-[color:var(--color-text-primary)] before:pointer-events-none before:absolute before:inset-[-1.5px] before:rounded-[inherit] before:p-1 before:content-[''] before:[background:linear-gradient(11.75deg,transparent_20.7%,color-mix(in_srgb,var(--color-text-ai)_calc(var(--opacity-disabled)*100%),transparent)_46.2%,transparent_74.9%),linear-gradient(90deg,color-mix(in_srgb,var(--color-border-strong)_calc(var(--opacity-disabled)*100%),transparent)_0%,color-mix(in_srgb,var(--color-border-strong)_calc(var(--opacity-disabled)*100%),transparent)_53.8%,color-mix(in_srgb,var(--color-border-subtle)_calc(var(--opacity-overlay)*100%),transparent)_100%)] before:[mask:linear-gradient(var(--color-bg-page)_0_0)_content-box_exclude,linear-gradient(var(--color-bg-page)_0_0)]";
