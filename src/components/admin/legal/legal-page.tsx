"use client";

// Legal (Figma Super Admin V2 › Legal, frames 1–5), in the panel's own parts: the page header "Legal",
// the editor at the top (one agreement's title and page text, "Legal › <name>", Cancel · Update —
// legal-editor.tsx), then "Legal Agreements List" with + Add New Agreement and a bordered row per
// agreement: its name (it opens the agreement's Version List), "Published" when it is (nothing when it
// isn't, as the Figma draws it), and ⋮ Edit · Publish / Unpublish. Edit opens that agreement in the
// editor (?edit=<id>).
//
// Every change is said in a toast with Undo; a held menu row says why (Publish waits for a version); New
// Agreement holds Create until a new name is typed; leaving or switching with unsaved editor changes asks
// first. Word fixes: "Add New Agreement" (the Figma said "Add New Legal" once), the dialog's button is
// "Create" from the start (its "Add Now" turned into "Create"), the action is "Unpublish" (its
// "Unpublished"). Prototype only: lib/admin/legal.ts.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, MoreVerticalIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, Divider, IconButton, Menu, ModalFrame, Page, PageHeader, Skeleton, TextInput, type MenuItem } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  NAME_MAX,
  agreementNameProblem,
  agreementOf,
  agreementsOf,
  newAgreementOf,
  publishHeldOf,
  versionsOf,
  withAgreement,
  withPage,
  type Agreement,
  type LegalStore,
  type PageForm,
} from "@/lib/admin/legal";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { HELD, TAP } from "../stories/story-parts";
import { LegalEditor, type LegalEditorHandle } from "./legal-editor";
import { agreementHref } from "./legal-parts";
import { useLegal } from "./use-legal";

export function LegalPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Legal />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const META = <Badge tone="neutral">Sample agreements</Badge>;
const FULL = "This browser couldn't save that. Free some space and try again.";
const DEFAULT_EDIT = "terms";

function Legal() {
  const { store, update, restore } = useLegal();
  const today = useToday();
  const toast = usePostToast();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [adding, setAdding] = React.useState(false);
  const [switchTo, setSwitchTo] = React.useState<string | null>(null);
  const dirtyRef = React.useRef(false);
  const editorRef = React.useRef<LegalEditorHandle>(null);
  const editorBoxRef = React.useRef<HTMLDivElement>(null);
  const onDirty = React.useCallback((d: boolean) => {
    dirtyRef.current = d;
  }, []);

  // Leaving the page with unsaved editor changes asks first (as the news editor does).
  const [leave, setLeave] = React.useState<string | null>(null);
  const done = React.useRef(false);
  React.useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current && !done.current) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || done.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setLeave(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  if (!store || !today) return <Loading />;
  const agreements = agreementsOf(store);
  const editId = search.get("edit");
  const editing = agreementOf(agreements, editId ?? DEFAULT_EDIT) ?? agreements[0];

  const change = (next: (s: LegalStore) => LegalStore, words: string) => {
    const before = store;
    if (!update(next)) return toast(FULL);
    toast(words, () => restore(before));
  };

  const openInEditor = (id: string) => {
    const sp = new URLSearchParams(search.toString());
    sp.set("edit", id);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    requestAnimationFrame(() => {
      editorBoxRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      editorRef.current?.focusTitle();
    });
  };

  const askEdit = (id: string) => {
    if (id === editing?.id) return openInEditor(id);
    if (dirtyRef.current) setSwitchTo(id);
    else openInEditor(id);
  };

  const save = (a: Agreement, f: PageForm) => {
    const before = store;
    if (!update((s) => withAgreement(s, withPage(a, f, Date.now())))) return false;
    dirtyRef.current = false;
    toast(`${a.name} page updated.`, () => restore(before));
    return true;
  };

  return (
    <>
      <PageHeader title="Legal" meta={META} />
      <Divider />
      <div className="flex flex-col gap-16">
        {editing && (
          <div ref={editorBoxRef} className="scroll-mt-16">
            <LegalEditor
              key={`${editing.id}:${editing.updatedAt}`}
              agreement={editing}
              onSave={(f) => save(editing, f)}
              onDirty={onDirty}
              handleRef={editorRef}
            />
          </div>
        )}

        <section aria-labelledby="legal-list" className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <h2 id="legal-list" className="m-0 text-lg font-medium leading-lg text-text-primary">
              Legal Agreements List
            </h2>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={TAP}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              onClick={() => setAdding(true)}
            >
              Add New Agreement
            </Button>
          </div>
          <ul className="m-0 flex list-none flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface p-8 max-md:p-4">
            {agreements.map((a) => {
              const held = publishHeldOf(versionsOf(store, a.id));
              const items: MenuItem[] = [
                { id: "edit", label: "Edit", onSelect: () => askEdit(a.id) },
                a.published
                  ? {
                      id: "unpublish",
                      label: "Unpublish",
                      onSelect: () => change((s) => withAgreement(s, { ...a, published: false }), `${a.name} unpublished. Creators can't open it now.`),
                    }
                  : {
                      id: "publish",
                      label: "Publish",
                      disabled: !!held,
                      hint: held ?? undefined,
                      onSelect: () => change((s) => withAgreement(s, { ...a, published: true }), `${a.name} published.`),
                    },
              ];
              return (
                <li key={a.id} className="flex min-h-24 items-center gap-6 rounded-lg border border-solid border-border bg-bg-surface py-4 pl-6 pr-4">
                  <Link
                    href={agreementHref(a.id)}
                    className="min-w-0 flex-1 text-md leading-md text-text-primary no-underline outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
                  >
                    {a.name}
                  </Link>
                  {a.published && <Badge tone="success">Published</Badge>}
                  <Menu
                    label={`Manage ${a.name}`}
                    items={items}
                    align="end"
                    trigger={(props) => (
                      <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label={`More for ${a.name}`} icon={<Icon icon={MoreVerticalIcon} size={16} />} />
                    )}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {adding && (
        <NewAgreementDialog
          agreements={agreements}
          onCancel={() => setAdding(false)}
          onCreate={(name) => {
            const a = newAgreementOf(name, agreements, today);
            if (!a) return false;
            const before = store;
            if (!update((s) => withAgreement(s, a))) return false;
            setAdding(false);
            toast(`${a.name} added. Create its first version to publish it.`, () => restore(before));
            return true;
          }}
        />
      )}
      <ConfirmDialog
        open={switchTo !== null}
        tone="primary"
        title="Leave your changes?"
        confirmLabel="Open the other agreement"
        cancelLabel="Keep editing"
        icon={Alert02Icon}
        onCancel={() => setSwitchTo(null)}
        onConfirm={() => {
          const id = switchTo;
          setSwitchTo(null);
          dirtyRef.current = false;
          if (id) openInEditor(id);
        }}
      >
        {`What you changed on the ${editing?.name ?? ""} page isn't kept until you press Update.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={leave !== null}
        title="Leave without updating?"
        confirmLabel="Leave"
        cancelLabel="Keep editing"
        icon={Alert02Icon}
        onCancel={() => setLeave(null)}
        onConfirm={() => {
          const to = leave;
          setLeave(null);
          done.current = true;
          if (to) router.push(to);
        }}
      >
        {`What you changed on the ${editing?.name ?? ""} page isn't kept until you press Update.`}
      </ConfirmDialog>
    </>
  );
}

// ── New Agreement (frames 4–5) ───────────────────────────────────────────────

function NewAgreementDialog({
  agreements,
  onCancel,
  onCreate,
}: {
  agreements: readonly Agreement[];
  onCancel: () => void;
  onCreate: (name: string) => boolean;
}) {
  const [name, setName] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const id = React.useId();
  const problem = agreementNameProblem(name, agreements);
  const shown = tried ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return inputRef.current?.focus();
    setFailed(!onCreate(name));
  };
  return (
    <ModalFrame open onClose={onCancel} title="New Agreement" size="sm" sheet initialFocus={inputRef}>
      <form onSubmit={submit} className="flex flex-col gap-10" noValidate>
        <Field label="Agreement Name" htmlFor={`${id}-name`} error={shown ?? undefined}>
          <TextInput
            size="lg"
            ref={inputRef}
            id={`${id}-name`}
            value={name}
            onValueChange={setName}
            placeholder="Type legal name here"
            maxLength={NAME_MAX}
            invalid={!!shown}
            aria-required="true"
            className={TAP}
          />
        </Field>
        {failed && <Banner tone="error">{FULL}</Banner>}
        <div className="flex flex-col items-end gap-3">
          <div className="flex w-full flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem && !shown ? `${id}-held` : undefined}
            >
              Create
            </Button>
          </div>
          {problem && !shown && (
            <span id={`${id}-held`} className="text-sm leading-sm text-text-secondary">
              {problem}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title="Legal" meta={META} />
      <div aria-busy="true" aria-label="Loading the agreements" className="flex flex-col gap-16">
        <Skeleton shape="block" size="lg" className="w-full rounded-xl" />
        <div className="flex flex-col gap-4 rounded-xl border border-solid border-border-subtle p-8">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </>
  );
}
