"use client";

// Create Project and Edit Project for a Utility Project (the Figma's "Create Project" button and its card
// menu's "Edit Project", 13402:113722; the Figma has no form, so this is the fields a Utility Project
// needs), in the panel's own drawer, as Create Presell Campaign draws one:
// - Project name, Description;
// - Pictures (up to 5, jpg or png; the first is the card's cover, the rest its slideshow);
// - Products (a name a row, Add product, up to 10; "2 Products" on the card counts them);
// - Collection: the Presell collection it is sold in (Blockchain Network › Collections), so it mints on
//   that collection's network and counts in that collection's campaigns.
// Cancel · Create Project (Save changes when editing), the button held with its reason; the rules are
// lib/admin/presell.ts utilityProblemsOf (a project can't leave a collection a campaign is selling now).

import * as React from "react";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, IconButton, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import type { AdminCollection, ChainNetwork } from "@/lib/admin/chains";
import {
  EMPTY_UTILITY_DRAFT,
  UTILITY_DESCRIPTION_MAX,
  UTILITY_IMAGES_MAX,
  UTILITY_NAME_MAX,
  UTILITY_PRODUCTS_MAX,
  draftOfUtility,
  sellingCampaignOf,
  utilityOfDraft,
  utilityProblemsOf,
  type Campaign,
  type UtilityDraft,
  type UtilityProblems,
  type UtilityProject,
} from "@/lib/admin/presell";
import { cn } from "@/lib/utils";
import { PictureField } from "./picture-field";
import { HELD, TAP } from "./presell-parts";

/** The moment a record is made (read when Save is pressed, never while drawing). */
const stampNow = () => Date.now();

const H3 = "m-0 text-lg font-semibold leading-lg text-text-primary";
const ORDER: readonly (keyof UtilityProblems)[] = ["name", "description", "images", "products", "collectionId"];

export function UtilityFormDrawer({
  editing,
  rows,
  networks,
  collections,
  campaigns,
  now,
  onSave,
  onClose,
}: {
  /** The project being edited, or null to create one. */
  editing: UtilityProject | null;
  rows: readonly UtilityProject[];
  networks: readonly ChainNetwork[];
  collections: readonly AdminCollection[];
  campaigns: readonly Campaign[];
  now: number;
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (u: UtilityProject) => boolean;
  onClose: () => void;
}) {
  const [d, setD] = React.useState<UtilityDraft>(() => (editing ? draftOfUtility(editing) : EMPTY_UTILITY_DRAFT));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  // Moving it out of a collection a campaign is selling now would change what the campaign sells.
  const leavingSale = !!editing && d.collectionId !== editing.collectionId && !!sellingCampaignOf(editing.collectionId, campaigns, now);
  const problems = utilityProblemsOf(d, rows, editing?.id ?? null, leavingSale);
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: keyof UtilityProblems) => (tried ? problems[k] : undefined);
  const set = <K extends keyof UtilityDraft>(k: K, v: UtilityDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const fieldId = (k: keyof UtilityProblems) => (k === "products" ? `${id}-product-0` : `${id}-${k}`);

  const collectionOptions: SelectOption[] = collections
    .filter((c) => c.type === "presell")
    .map((c) => ({ value: c.id, label: c.name, sub: networks.find((n) => n.id === c.networkId)?.name }));
  const selling = d.collectionId ? sellingCampaignOf(d.collectionId, campaigns, now) : null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
      return;
    }
    if (!onSave(utilityOfDraft(d, editing, stampNow()))) setFailed(true);
  };

  const setProduct = (i: number, v: string) => setD((x) => ({ ...x, products: x.products.map((p, j) => (j === i ? v : p)) }));
  const fullProducts = d.products.length >= UTILITY_PRODUCTS_MAX;

  return (
    <Drawer
      open
      onClose={onClose}
      title={editing ? "Edit Project" : "Create Project"}
      description="A Utility Project is one of IDEEZA's own projects, sold as a Utility NFT in a Presell collection."
      footer={
        <div className="flex flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!first || undefined}
              aria-describedby={first ? `${id}-reason` : undefined}
            >
              {editing ? "Save changes" : "Create Project"}
            </Button>
          </div>
          {first && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {tried ? "Fix the fields marked above to save." : problems[first]}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={save} noValidate className="relative flex flex-col gap-12 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the project wasn&rsquo;t saved. Take out a picture or two and try again.</Banner>}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>General</h3>
          <Field label="Project name" htmlFor={fieldId("name")} error={show("name")} errorId={`${fieldId("name")}-err`}>
            <TextInput
              id={fieldId("name")}
              size="lg"
              value={d.name}
              onValueChange={(v) => set("name", v)}
              placeholder="Enter project name"
              maxLength={UTILITY_NAME_MAX}
              autoComplete="off"
              invalid={!!show("name")}
              aria-invalid={!!show("name") || undefined}
              aria-describedby={show("name") ? `${fieldId("name")}-err` : undefined}
            />
          </Field>
          <Field label="Description" htmlFor={fieldId("description")} error={show("description")} errorId={`${fieldId("description")}-err`}>
            <Textarea
              id={fieldId("description")}
              value={d.description}
              onValueChange={(v) => set("description", v)}
              placeholder="Write project description here..."
              maxLength={UTILITY_DESCRIPTION_MAX}
              rows={4}
              invalid={!!show("description")}
            />
          </Field>
          <PictureField
            id={fieldId("images")}
            label="Pictures"
            pictures={d.images}
            max={UTILITY_IMAGES_MAX}
            onChange={(next) => set("images", next)}
            error={show("images")}
            nameOf={(i) => `Picture ${i + 1}`}
            hint={`Up to ${UTILITY_IMAGES_MAX} pictures. The first is the card's cover; the card shows the rest as a slideshow.`}
          />
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className={H3}>Products</h3>
            <Button
              type="button"
              hierarchy="secondary"
              size="sm"
              className={cn(TAP, HELD)}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              aria-disabled={fullProducts || undefined}
              aria-describedby={fullProducts ? `${id}-products-full` : undefined}
              onClick={() => !fullProducts && set("products", [...d.products, ""])}
            >
              Add product
            </Button>
          </div>
          <ol role="list" aria-label="Products" className="m-0 flex list-none flex-col gap-4 p-0">
            {d.products.map((p, i) => (
              <li key={i} className="flex items-center gap-4">
                <TextInput
                  id={`${id}-product-${i}`}
                  size="lg"
                  value={p}
                  onValueChange={(v) => setProduct(i, v)}
                  placeholder={i === 0 ? "e.g. Watch body" : "Another product's name"}
                  aria-label={`Product ${i + 1}`}
                  maxLength={UTILITY_NAME_MAX}
                  autoComplete="off"
                  invalid={i === 0 && !!show("products")}
                  aria-invalid={(i === 0 && !!show("products")) || undefined}
                  aria-describedby={i === 0 && show("products") ? `${id}-products-err` : undefined}
                  containerClassName="min-w-0 flex-1"
                />
                {d.products.length > 1 && (
                  <IconButton
                    type="button"
                    hierarchy="ghost"
                    size="md"
                    icon={<Icon icon={Cancel01Icon} size={16} />}
                    aria-label={`Remove product ${i + 1}${p.trim() ? `, ${p.trim()}` : ""}`}
                    className={TAP}
                    onClick={() => set("products", d.products.filter((_, j) => j !== i))}
                  />
                )}
              </li>
            ))}
          </ol>
          {show("products") ? (
            <span id={`${id}-products-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problems.products}
            </span>
          ) : (
            <span id={`${id}-products-full`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
              {fullProducts ? `Up to ${UTILITY_PRODUCTS_MAX} products.` : "The card counts them: one name a product."}
            </span>
          )}
        </section>

        <section className="flex flex-col gap-6">
          <h3 className={H3}>Collection</h3>
          <SelectMenu
            id={fieldId("collectionId")}
            label="Presell collection"
            placeholder="Select Collection"
            value={d.collectionId || null}
            onChange={(v) => set("collectionId", v)}
            options={collectionOptions}
            error={show("collectionId")}
            hint={
              selling && editing?.collectionId !== d.collectionId
                ? `${selling.name} is selling this collection now; a project added to it counts from its next campaign.`
                : "It mints on the collection's network and is sold in its campaigns."
            }
          />
        </section>
      </form>
    </Drawer>
  );
}
