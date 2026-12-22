"use client";

// Collections' "Add New Collection" (Figma 2344:8961 … 2347:39171) and "Edit Collection" (13394:42958):
// a DS ModalFrame (a sheet on a phone) with the Figma's fields in its order —
// - Name of collection;
// - Blockchain Mint: the Active networks only (an inactive one mints nothing; an edited collection keeps
//   its own network listed);
// - Collection type: Project · Part · Component · Presell;
// - Description;
// - Collection Image (File type: jpg, png): several pictures as 116 px tiles, each with its trash button,
//   a tile with the DS Spinner while a picture is read (the Figma's uploading tile), and "Choose Image".
//   Pictures are made smaller before they are kept in this browser.
// While the collection holds anything (minted projects, Utility Projects, campaigns), its Blockchain Mint
// and Collection type are locked with why: what is minted can't move to another chain or kind.
// Cancel · Add new (Save changes when editing; the Figma's edit kept "Add new"), held with its reason.

import * as React from "react";
import { Delete02Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, SelectMenu, Spinner, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { shrink } from "@/components/manufacturing/orders/dispute-files";
import {
  COLLECTION_DESCRIPTION_MAX,
  COLLECTION_IMAGES_MAX,
  COLLECTION_IMAGE_TYPES,
  COLLECTION_TYPES,
  COLLECTION_TYPE_WORD,
  collectionProblemsOf,
  type AdminCollection,
  type ChainNetwork,
  type CollectionDraft,
  type CollectionProblems,
  type CollectionType,
} from "@/lib/admin/chains";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "./chain-parts";

const ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";
const TYPE_OPTIONS: SelectOption<CollectionType>[] = COLLECTION_TYPES.map((t) => ({ value: t, label: COLLECTION_TYPE_WORD[t] }));
const ORDER: readonly (keyof CollectionProblems)[] = ["name", "networkId", "type", "description"];
const isPicture = (f: File) => (COLLECTION_IMAGE_TYPES as readonly string[]).includes(f.type) || /\.(jpe?g|png)$/i.test(f.name);

export function CollectionFormDialog({
  initial,
  editing,
  rows,
  networks,
  locked,
  onSave,
  onClose,
}: {
  initial: CollectionDraft;
  editing: AdminCollection | null;
  rows: readonly AdminCollection[];
  networks: readonly ChainNetwork[];
  /** Why its chain and type can't change (it holds something), or null. */
  locked: string | null;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSave: (d: CollectionDraft) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [draft, setDraft] = React.useState<CollectionDraft>(initial);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [reading, setReading] = React.useState(0);
  const [refused, setRefused] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  const problems = collectionProblemsOf(draft, rows, editing?.id ?? null);
  const first = ORDER.find((k) => problems[k]);
  const ok = !first && reading === 0;
  const reason = reading ? "Wait for the pictures to be read." : first ? (tried ? "Fix the fields marked above." : problems[first]) : null;
  const set = <K extends keyof CollectionDraft>(k: K, v: CollectionDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const show = (k: keyof CollectionProblems) => (tried ? problems[k] : undefined);

  const options: SelectOption[] = networks
    .filter((n) => n.status === "active" || n.id === editing?.networkId)
    .map((n) => ({ value: n.id, label: n.name, sub: `Chain ID ${n.chainId}${n.status === "active" ? "" : " · Inactive"}` }));
  const network = networks.find((n) => n.id === draft.networkId) ?? null;

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setRefused(null);
    const room = Math.max(0, COLLECTION_IMAGES_MAX - draft.images.length - reading);
    const files = Array.from(list);
    const pictures = files.filter(isPicture).slice(0, room);
    if (pictures.length < files.filter(isPicture).length) setRefused(`Up to ${COLLECTION_IMAGES_MAX} pictures.`);
    const wrong = files.find((f) => !isPicture(f));
    if (wrong) setRefused(`${wrong.name} isn't a jpg or png picture.`);
    if (inputRef.current) inputRef.current.value = "";
    if (!pictures.length) return;
    setReading((r) => r + pictures.length);
    const read = await Promise.all(pictures.map((f) => shrink(f, 960)));
    setReading((r) => r - pictures.length);
    const bad = pictures.find((_, i) => !read[i]);
    if (bad) setRefused(`${bad.name} couldn't be read as a picture.`);
    setDraft((d) => ({ ...d, images: [...d.images, ...read.filter((u): u is string => !!u)].slice(0, COLLECTION_IMAGES_MAX) }));
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSave(draft)) setFailed(true);
  };

  const room = draft.images.length + reading < COLLECTION_IMAGES_MAX;

  return (
    <ModalFrame
      open
      onClose={onClose}
      title={editing ? "Edit Collection" : "Add New Collection"}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!ok || undefined}
              aria-describedby={reason ? `${id}-reason` : undefined}
            >
              {editing ? "Save changes" : "Add new"}
            </Button>
          </div>
          {reason && (
            <span id={`${id}-reason`} className={cn("text-right text-sm leading-sm", tried && first ? "text-[color:var(--color-input-error-text)]" : "text-text-secondary")}>
              {reason}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={save} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the collection wasn&rsquo;t saved. Take out a picture or two and try again.</Banner>}

        <Field label="Name of collection" htmlFor={`${id}-name`} error={show("name")} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={draft.name}
            onValueChange={(v) => set("name", v)}
            placeholder="Type the collection's name"
            maxLength={80}
            autoComplete="off"
            invalid={!!show("name")}
            aria-invalid={!!show("name") || undefined}
            aria-describedby={show("name") ? `${id}-name-err` : undefined}
          />
        </Field>

        {locked && editing ? (
          <>
            <LockedField label="Blockchain Mint" value={network?.name ?? "A deleted network"} hint={`${locked.replace(/\.$/, "")}, so its blockchain can't change.`} />
            <LockedField label="Collection type" value={COLLECTION_TYPE_WORD[editing.type]} hint={`${locked.replace(/\.$/, "")}, so its type can't change.`} />
          </>
        ) : (
          <>
            <SelectMenu
              id={`${id}-network`}
              label="Blockchain Mint"
              placeholder="Choose your preferred blockchain"
              value={draft.networkId || null}
              onChange={(v) => set("networkId", v)}
              options={options}
              error={show("networkId")}
              hint={options.length ? "Active networks only." : "No network is Active. Make one Active in Blockchain Network first."}
            />
            <SelectMenu<CollectionType>
              id={`${id}-type`}
              label="Collection type"
              placeholder="Choose the collection type"
              value={draft.type || null}
              onChange={(v) => set("type", v)}
              options={TYPE_OPTIONS}
              error={show("type")}
            />
          </>
        )}

        <Field label="Description" htmlFor={`${id}-description`} error={show("description")} errorId={`${id}-description-err`}>
          <Textarea
            id={`${id}-description`}
            rows={4}
            value={draft.description}
            onValueChange={(v) => set("description", v)}
            placeholder="Write the collection's description here"
            maxLength={COLLECTION_DESCRIPTION_MAX}
            invalid={!!show("description")}
            aria-invalid={!!show("description") || undefined}
          />
        </Field>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p id={`${id}-images`} className="m-0 flex flex-col text-md leading-md text-[color:var(--color-input-label)]">
              Collection Image
              <span className="text-sm leading-sm text-text-secondary">(File type: jpg, png)</span>
            </p>
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn(TAP, HELD, "border-dashed")}
              iconLeading={<Icon icon={Upload04Icon} size={16} />}
              aria-disabled={!room || undefined}
              aria-describedby={`${id}-images-note`}
              onClick={() => room && inputRef.current?.click()}
            >
              Choose Image
            </Button>
          </div>
          {(draft.images.length > 0 || reading > 0) && (
            <ul role="list" aria-labelledby={`${id}-images`} className="m-0 flex list-none flex-wrap gap-6 p-0">
              {draft.images.map((src, i) => (
                <li key={`${i}-${src.slice(-16)}`} className="relative size-[116px] overflow-hidden rounded-lg border border-solid border-border-subtle bg-bg-subtle">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Collection picture ${i + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove picture ${i + 1}`}
                    onClick={() => set("images", draft.images.filter((_, j) => j !== i))}
                    className="absolute right-2 top-2 inline-flex size-[28px] items-center justify-center rounded-md bg-bg-surface text-text-secondary outline-none hover:text-[color:var(--color-icon-error)] focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    <Icon icon={Delete02Icon} size={16} />
                  </button>
                </li>
              ))}
              {Array.from({ length: reading }, (_, i) => (
                <li key={`reading-${i}`} aria-label="Reading a picture" className="flex size-[116px] items-center justify-center rounded-lg bg-bg-subtle">
                  <Spinner size={32} />
                </li>
              ))}
            </ul>
          )}
          <span id={`${id}-images-note`} role={refused ? "alert" : undefined} className={cn("text-sm leading-sm", refused ? "text-[color:var(--color-input-error-text)]" : "text-[color:var(--color-input-helper)]")}>
            {refused ?? (room ? `Up to ${COLLECTION_IMAGES_MAX} pictures. The first is the list's thumbnail.` : `That's ${COLLECTION_IMAGES_MAX} pictures, the most it takes. Remove one to add another.`)}
          </span>
          <input ref={inputRef} type="file" multiple accept={ACCEPT} aria-label="Choose Image" tabIndex={-1} className="sr-only" onChange={(e) => void add(e.target.files)} />
        </div>
      </form>
    </ModalFrame>
  );
}
