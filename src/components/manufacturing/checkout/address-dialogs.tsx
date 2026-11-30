"use client";

// Saved addresses at checkout (F08–F12, X4, X19; CO-01, CO-17, CO-20, CO-02). They live in the
// manufacturing record, so they are kept on the account for the next order.
// - AddressFields: Country, City, Address — the Add / Edit dialogs and the Billing Address form.
// - AddressDialog: "Add new Address" (Save) or "Edit Address" (Update), with "Set as default
//   address".
// - AddressChooser (several addresses, CO-17): "Shipping Address" with a radio card per address
//   (edit, delete), "Set Default" + "+ Add Another Address", Cancel · Save. The order ships to the
//   default address, so Save makes the one picked the default; "Set Default" is a button that does
//   it at once and keeps the list open (UX study U22), the default wearing a Default chip. Delete
//   asks first, then a toast with Undo.
// City is a text field: the app has no list of cities to offer (the Figma draws a dropdown).

import * as React from "react";
import { Delete02Icon, PencilEdit02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { usePostToast } from "@/components/innovations/toast";
import { Badge, Button, Checkbox, ConfirmDialog, IconButton, ModalFrame, Radio, SelectMenu, TextInput, linkVariants, type SelectOption } from "@/components/ideeza";
import { COUNTRIES } from "@/lib/account/countries";
import { addAddress, addressText, deleteAddress, editAddress, setDefaultAddress, type AddressFields as Fields } from "@/lib/manufacturing/rules";
import { changeManufacturing } from "@/lib/manufacturing/store";
import type { Address } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { CHOICE, CHOICE_OFF, CHOICE_ON, ERROR, LABEL } from "./styles";

const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.name, label: c.name }));

export type AddressDraft = { country: string; city: string; line: string };
export const EMPTY_ADDRESS: AddressDraft = { country: "", city: "", line: "" };
type FieldErrors = Partial<Record<keyof AddressDraft, string>>;

/** Each empty field's message (rules.addressProblem's words, field by field). */
export function addressErrorsOf(a: AddressDraft): FieldErrors {
  const e: FieldErrors = {};
  if (!a.country.trim()) e.country = "Enter the country.";
  if (!a.city.trim()) e.city = "Enter the city.";
  if (!a.line.trim()) e.line = "Enter the address.";
  return e;
}

/** Country · City (two columns from a 480 px container) and Address. */
export function AddressFields({ value, onChange, errors = {} }: { value: AddressDraft; onChange: (next: AddressDraft) => void; errors?: FieldErrors }) {
  const ids = { country: React.useId(), city: React.useId(), line: React.useId() };
  // A stored country the list doesn't name still shows.
  const options = value.country && !COUNTRY_OPTIONS.some((o) => o.value === value.country) ? [{ value: value.country, label: value.country }, ...COUNTRY_OPTIONS] : COUNTRY_OPTIONS;
  const set = (k: keyof AddressDraft) => (v: string) => onChange({ ...value, [k]: v });
  const help = (id: string, text?: string) =>
    text ? (
      <p id={`${id}-error`} className={ERROR}>
        {text}
      </p>
    ) : null;
  return (
    <div className="flex flex-col gap-[16px] [container-type:inline-size]">
      <div className="grid grid-cols-1 gap-[16px] [@container(min-width:480px)]:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-[6px]">
          <label htmlFor={ids.country} className={LABEL}>
            Country
          </label>
          <SelectMenu id={ids.country} ariaLabel="Country" placeholder="Choose a country" value={value.country || null} onChange={set("country")} options={options} error={errors.country} />
        </div>
        <div className="flex min-w-0 flex-col gap-[6px]">
          <label htmlFor={ids.city} className={LABEL}>
            City
          </label>
          <TextInput
            id={ids.city}
            size="lg"
            autoComplete="address-level2"
            value={value.city}
            onValueChange={set("city")}
            invalid={!!errors.city}
            aria-invalid={!!errors.city || undefined}
            aria-describedby={errors.city ? `${ids.city}-error` : undefined}
          />
          {help(ids.city, errors.city)}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-[6px]">
        <label htmlFor={ids.line} className={LABEL}>
          Address
        </label>
        <TextInput
          id={ids.line}
          size="lg"
          autoComplete="street-address"
          value={value.line}
          onValueChange={set("line")}
          invalid={!!errors.line}
          aria-invalid={!!errors.line || undefined}
          aria-describedby={errors.line ? `${ids.line}-error` : undefined}
        />
        {help(ids.line, errors.line)}
      </div>
    </div>
  );
}

/** A labelled DS checkbox row ("Set as default address", "Use shipping address as …", "Remember me"). */
export function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-[var(--touch-min)] cursor-pointer items-center gap-[10px] self-start text-md leading-md text-text-primary">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="inline-flex rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-border-focus">
        <Checkbox checked={checked} decorative size="sm" />
      </span>
      {children}
    </label>
  );
}

/** "Add new Address" (CO-20) or "Edit Address" (CO-01). `onSaved` gets the address id. */
export function AddressDialog({
  open,
  address,
  firstAddress = false,
  covered = false,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Edit this one; null = add. */
  address: Address | null;
  /** No address saved yet: the first one is the default whatever the box says. */
  firstAddress?: boolean;
  covered?: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [value, setValue] = React.useState<AddressDraft>(address ? { country: address.country, city: address.city, line: address.line } : EMPTY_ADDRESS);
  const [isDefault, setIsDefault] = React.useState(address ? address.isDefault : true);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [failed, setFailed] = React.useState<string | null>(null);

  const save = () => {
    const e = addressErrorsOf(value);
    setErrors(e);
    if (Object.keys(e).length) return;
    const fields: Fields = { ...value, isDefault: isDefault || firstAddress };
    const r = changeManufacturing((d) => (address ? editAddress(d, address.id, fields) : addAddress(d, fields)));
    if (!r.ok) {
      setFailed(r.reason);
      return;
    }
    onSaved(r.id ?? address?.id ?? "");
  };

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      covered={covered}
      size="sm"
      sheet
      title={address ? "Edit Address" : "Add new Address"}
      footer={
        <div className="grid w-full grid-cols-2 gap-[12px]">
          <Button hierarchy="secondary" size="lg" onClick={onClose}>
            Cancel
          </Button>
          <Button hierarchy="primary" size="lg" onClick={save}>
            {address ? "Update" : "Save"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-[12px]">
        <AddressFields
          value={value}
          onChange={(next) => {
            setValue(next);
            setErrors({});
            setFailed(null);
          }}
          errors={errors}
        />
        <CheckRow checked={isDefault || firstAddress} onChange={(v) => !firstAddress && setIsDefault(v)}>
          Set as default address
        </CheckRow>
        {failed && (
          <p role="alert" className={ERROR}>
            {failed}
          </p>
        )}
      </div>
    </ModalFrame>
  );
}

/** Country / City / Address as the address card draws them (label left, value right of it). */
export function AddressRows({ a }: { a: Pick<Address, "country" | "city" | "line"> }) {
  return (
    <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-[24px] gap-y-[6px]">
      {(
        [
          ["Country", a.country],
          ["City", a.city],
          ["Address", a.line],
        ] as const
      ).map(([k, v]) => (
        <React.Fragment key={k}>
          <dt className="text-md leading-md text-text-secondary">{k}</dt>
          <dd className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

/** "Shipping" and, when it bills there too, "Billing" (F08). */
export function AddressChips({ billing }: { billing: boolean }) {
  return (
    <span className="flex flex-wrap gap-[6px]">
      <Badge tone="brand">Shipping</Badge>
      {billing && <Badge tone="brand">Billing</Badge>}
    </span>
  );
}

/** Several addresses (CO-17). Save ships to the one picked and makes it the default. */
export function AddressChooser({ open, addresses, billing, onClose }: { open: boolean; addresses: readonly Address[]; billing: boolean; onClose: () => void }) {
  const toast = usePostToast();
  const current = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const [picked, setPicked] = React.useState<string | null>(current?.id ?? null);
  const [editing, setEditing] = React.useState<Address | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Address | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const refs = React.useRef<(HTMLDivElement | null)[]>([]);
  const labelId = React.useId();
  const chosen = addresses.some((a) => a.id === picked) ? picked : (current?.id ?? null);
  const chosenIsDefault = !!chosen && current?.id === chosen && !!current?.isDefault;

  const makeDefault = () => {
    if (!chosen) return;
    const r = changeManufacturing((d) => setDefaultAddress(d, chosen));
    setFailed(r.ok ? null : r.reason);
    if (r.ok) toast("Default address set");
  };

  const save = () => {
    if (!chosen) {
      onClose();
      return;
    }
    const r = changeManufacturing((d) => setDefaultAddress(d, chosen));
    if (!r.ok) {
      setFailed(r.reason);
      return;
    }
    onClose();
  };

  const remove = (a: Address) => {
    setDeleting(null);
    const r = changeManufacturing((d) => deleteAddress(d, a.id));
    if (!r.ok) {
      setFailed(r.reason);
      return;
    }
    toast("Address deleted", () => {
      changeManufacturing((d) => addAddress(d, { country: a.country, city: a.city, line: a.line, isDefault: a.isDefault }));
    });
  };

  const move = (from: number, dir: 1 | -1) => {
    const next = (from + dir + addresses.length) % addresses.length;
    setPicked(addresses[next].id);
    refs.current[next]?.focus();
  };

  return (
    <>
      <ModalFrame
        open={open}
        onClose={onClose}
        covered={!!editing || !!deleting}
        size="sm"
        sheet
        title="Shipping Address"
        footer={
          <div className="grid w-full grid-cols-2 gap-[12px]">
            <Button hierarchy="secondary" size="lg" onClick={onClose}>
              Cancel
            </Button>
            <Button hierarchy="primary" size="lg" onClick={save}>
              Save
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-[8px]">
            <span id={labelId} className="sr-only">
              Saved addresses
            </span>
            <Button
              hierarchy="secondary"
              size="sm"
              disabled={!chosen || chosenIsDefault}
              title={chosenIsDefault ? "This address is the default" : undefined}
              className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]"
              onClick={makeDefault}
            >
              Set Default
            </Button>
            <button type="button" onClick={() => setEditing("new")} className={cn(linkVariants({ size: "md" }), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
              <Icon icon={PlusSignIcon} size={16} />
              Add Another Address
            </button>
          </div>
          <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-[12px]">
            {addresses.map((a, i) => {
              const on = a.id === chosen;
              return (
                <div key={a.id} className={cn(CHOICE, "items-start", on ? CHOICE_ON : CHOICE_OFF)}>
                  <div
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    role="radio"
                    aria-checked={on}
                    aria-label={addressText(a)}
                    tabIndex={on ? 0 : -1}
                    onClick={() => setPicked(a.id)}
                    onKeyDown={(e) => {
                      if (e.key === " " || e.key === "Enter") {
                        e.preventDefault();
                        setPicked(a.id);
                      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                        e.preventDefault();
                        move(i, 1);
                      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                        e.preventDefault();
                        move(i, -1);
                      }
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-[12px] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    <Radio checked={on} decorative size="sm" className="mt-[2px]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-[8px]">
                      {(on || a.isDefault) && (
                        <span className="flex flex-wrap gap-[6px]">
                          {a.isDefault && <Badge tone="neutral">Default</Badge>}
                          {on && <AddressChips billing={billing} />}
                        </span>
                      )}
                      <AddressRows a={a} />
                    </span>
                  </div>
                  <span className="flex shrink-0 gap-[2px]">
                    <IconButton hierarchy="ghost" size="sm" aria-label={`Edit ${addressText(a)}`} icon={<Icon icon={PencilEdit02Icon} size={16} />} onClick={() => setEditing(a)} />
                    <IconButton hierarchy="ghost" size="sm" aria-label={`Delete ${addressText(a)}`} icon={<Icon icon={Delete02Icon} size={16} />} onClick={() => setDeleting(a)} />
                  </span>
                </div>
              );
            })}
          </div>
          {failed && (
            <p role="alert" className={ERROR}>
              {failed}
            </p>
          )}
        </div>
      </ModalFrame>
      {editing && (
        <AddressDialog
          open
          address={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            setEditing(null);
            if (id) setPicked(id);
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete this address?"
        confirmLabel="Delete"
        icon={Delete02Icon}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove(deleting)}
      >
        {deleting ? `${addressText(deleting)} will be removed from your saved addresses.` : ""}
      </ConfirmDialog>
    </>
  );
}
