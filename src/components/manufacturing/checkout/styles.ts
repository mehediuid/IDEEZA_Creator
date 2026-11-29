// Secure Checkout's shared class names: the bordered card each section sits in (as the kit's rails
// are drawn), its title, a field's label and its error line. Tokens only.

export const CARD = "rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [@container(min-width:720px)]:px-[20px]";
export const CARD_TITLE = "m-0 text-lg font-semibold leading-lg text-text-primary";
export const LABEL = "text-md font-medium leading-md text-text-primary";
export const ERROR = "m-0 text-sm leading-sm text-text-error";
/** A choice card (a way to pay, a token, an address): DS radio inside, brand edge when picked. */
export const CHOICE =
  "flex min-h-[var(--touch-min)] items-center gap-[12px] rounded-xl border border-solid px-[16px] py-[12px] text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus";
export const CHOICE_ON = "border-border-brand bg-bg-brand-subtle";
export const CHOICE_OFF = "border-border bg-bg-surface hover:bg-bg-subtle";
