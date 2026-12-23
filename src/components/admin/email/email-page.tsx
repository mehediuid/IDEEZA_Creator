"use client";

// Super Admin › Email (Figma Super Admin V2 › Email, 1050:139801): IDEEZA Support's mailbox,
// support@ideeza.com (sample mail: nothing leaves this browser).
// - The rail (a card, as the Figma's): Compose (the page's one brand button), a hairline, then Inbox (how
//   many mails it holds, the Figma's "2,585") · Sent · Draft · Template · Groups · Trash. Below 768 px Compose
//   and the folders are one row that scrolls.
// - The folder is in the address (?folder=), a mail open in it (?mail=), a template (?template=, new for
//   a new one). Search and the filter stay over an open Inbox, Sent or Draft mail (a12–a17, b05), and ‹ ›
//   walk the folder as listed; an open Trash mail fills the space alone (a27).
// - Inbox mail is written by the people on the panel: creators from User Management, freelancers and
//   manufacturers from Service Providers, the staff from Payroll, investors from Investor › Contact. Sent
//   also lists what Service Provider › Documents and Investor › Documents sent, and User Management's
//   invitations ("You're invited to IDEEZA"), read from their records.
// - Every change says so in the page's toast with Undo: moved to Trash, marked read/unread, moved back,
//   deleted forever (asked first), sent, kept as a draft, templates and groups saved or deleted.
// Rules, samples and words: lib/admin/email.ts. Record: ideeza:admin:email (use-email.ts).

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Delete02Icon, Mail01Icon, Note01Icon, PencilEdit02Icon, SentIcon, UserGroupIcon, File02Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, Divider, Page, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  EMPTY_COMPOSE,
  FOLDERS,
  FOLDER_WORD,
  NO_MAIL_FILTERS,
  filterMails,
  formOfMail,
  inPlace,
  isBlankForm,
  isFolder,
  mailOfForm,
  nextIdOf,
  placeOf,
  sameForm,
  unreadOf,
  withDeletedForever,
  withGroup,
  withMail,
  withRead,
  withRestored,
  withTemplate,
  withTemplateApplied,
  withTrashed,
  withoutGroup,
  withoutTemplate,
  type Box,
  type ComposeForm,
  type EmailStore,
  type Folder,
  type Mail,
  type MailFilters,
  type Template,
} from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { Composer, TemplateGallery, type ComposerState } from "./composer";
import { TAP } from "./email-parts";
import { GroupsFolder } from "./groups";
import { ListSkeleton, MailList, MailToolbar, type ListActions } from "./mail-list";
import { MailReader, type ReaderActions } from "./mail-reader";
import { TemplateView, TemplatesFolder } from "./templates";
import { useMailbox, type Mailbox } from "./use-email";

const TITLE = "Email";

const FOLDER_ICON: Record<Folder, IconValue> = {
  inbox: Mail01Icon,
  sent: SentIcon,
  draft: File02Icon,
  template: Note01Icon,
  groups: UserGroupIcon,
  trash: Delete02Icon,
};

export function EmailPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <EmailView />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Loading() {
  return (
    <>
      <h1 className="sr-only">{TITLE}</h1>
      <div className="flex gap-8">
        <Skeleton className="hidden h-[320px] w-[232px] shrink-0 rounded-xl xl:block" />
        <div className="min-w-0 flex-1">
          <ListSkeleton />
        </div>
      </div>
    </>
  );
}

function EmailView() {
  const box = useMailbox();
  if (!box) return <Loading />;
  return <Mailroom box={box} />;
}

function Mailroom({ box }: { box: Mailbox }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = usePostToast();
  const { mails, templates, groups, directory: dir, store, update, restore } = box;

  const asked = search.get("folder");
  const folder: Folder = isFolder(asked) ? asked : "inbox";
  const mailId = search.get("mail");
  const templateId = search.get("template");
  const hrefOf = React.useCallback(
    (f: Folder, extra?: Record<string, string>) => {
      const sp = new URLSearchParams();
      if (f !== "inbox") sp.set("folder", f);
      for (const [k, v] of Object.entries(extra ?? {})) sp.set(k, v);
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname],
  );
  const go = (href: string) => router.push(href, { scroll: false });

  // Search and filter belong to the folder; a new folder starts clean.
  const [filters, setFilters] = React.useState<MailFilters>(NO_MAIL_FILTERS);
  const [seenFolder, setSeenFolder] = React.useState(folder);
  if (seenFolder !== folder) {
    setSeenFolder(folder);
    setFilters(NO_MAIL_FILTERS);
  }
  const [composer, setComposer] = React.useState<ComposerState | null>(null);
  const [gallery, setGallery] = React.useState(false);
  const [createGroup, setCreateGroup] = React.useState(false);
  const [forever, setForever] = React.useState<string[] | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const openMail = mailId ? (mails.find((m) => m.id === mailId) ?? null) : null;
  const place = folder === "template" || folder === "groups" ? null : (folder as Box | "trash");
  const listPlace = openMail ? placeOf(openMail) : place;
  const rows = React.useMemo(() => (listPlace ? filterMails(inPlace(mails, listPlace), filters) : []), [mails, listPlace, filters]);
  const listHref = hrefOf(listPlace ?? folder);

  // An unread mail opened is read.
  React.useEffect(() => {
    if (openMail && openMail.box === "inbox" && !openMail.read && openMail.trashedAt === null) update((s) => withRead(s, mails, [openMail.id], true));
  }, [openMail, mails, update]);

  /** A change with its words and Undo (the record as it was). */
  const change = (fn: (s: EmailStore) => EmailStore, words: string, after?: () => void) => {
    const before = store;
    if (!update(fn)) return false;
    toast(words, () => restore(before));
    after?.();
    return true;
  };
  const leaveIfOpen = (ids: readonly string[]) => {
    if (mailId && ids.includes(mailId)) go(listHref);
  };
  const n = (ids: readonly string[], one: string, many: string) => (ids.length === 1 ? one : many.replace("{n}", String(ids.length)));

  const trash = (ids: string[]) =>
    change(
      (s) => withTrashed(s, mails, ids, Date.now()),
      n(ids, "This mail moved to Trash.", "{n} mails moved to Trash."),
      () => leaveIfOpen(ids),
    );
  const setRead = (ids: string[], read: boolean) =>
    change(
      (s) => withRead(s, mails, ids, read),
      read ? n(ids, "Marked as read.", "{n} mails marked as read.") : n(ids, "Marked as unread.", "{n} mails marked as unread."),
      () => {
        if (!read) leaveIfOpen(ids);
      },
    );
  const restoreMails = (ids: string[]) => {
    const one = ids.length === 1 ? mails.find((m) => m.id === ids[0]) : null;
    change(
      (s) => withRestored(s, mails, ids),
      one ? `Moved back to ${FOLDER_WORD[one.box]}.` : `${ids.length} mails moved back.`,
      () => leaveIfOpen(ids),
    );
  };
  const deleteForever = (ids: string[]) =>
    change(
      (s) => withDeletedForever(s, ids),
      ids.length === 1 ? "This mail was deleted forever." : `${ids.length} mails deleted forever.`,
      () => leaveIfOpen(ids),
    );

  const send = (form: ComposeForm, draftId: string | null): boolean => {
    const id = nextIdOf(
      mails.map((m) => m.id),
      "out-",
    );
    const mail = mailOfForm(form, id, "sent", Date.now(), groups, dir);
    return change((s) => {
      const sent = withMail(s, mail);
      return draftId ? withDeletedForever(sent, [draftId]) : sent;
    }, "Mail sent.");
  };
  const saveTemplateOf = (form: ComposeForm, name: string) => {
    const id = nextIdOf(
      templates.map((t) => t.id),
      "tpl-",
    );
    const t: Template = {
      id,
      name,
      subject: form.subject.trim(),
      body: form.body,
      files: form.files.map((f) => ({ ...f })),
      banner: null,
      updatedAt: Date.now(),
      sample: false,
    };
    const before = store;
    if (update((s) => withTemplate(s, t))) toast(`Saved as the template ${name}.`, () => restore(before));
  };

  const closeComposer = () => {
    if (!composer) return;
    const { form, draftId } = composer;
    const old = draftId ? mails.find((m) => m.id === draftId) : null;
    setComposer(null);
    if (isBlankForm(form) || (old && sameForm(form, formOfMail(old)))) return;
    const id =
      draftId ??
      nextIdOf(
        mails.map((m) => m.id),
        "draft-",
      );
    change((s) => withMail(s, mailOfForm(form, id, "draft", Date.now(), groups, dir)), old ? "Draft saved." : "Saved to Draft.");
  };
  const startCompose = () => {
    if (composer) setComposer({ ...composer, mode: composer.mode === "minimized" ? "docked" : composer.mode });
    else setGallery(true);
  };
  const editDraft = (m: Mail) => {
    if (composer && composer.draftId !== m.id) closeComposer();
    setComposer({ draftId: m.id, form: formOfMail(m), mode: "docked" });
  };
  const toCreateGroup = () => {
    if (composer) setComposer({ ...composer, mode: "minimized" });
    setCreateGroup(true);
    go(hrefOf("groups"));
  };

  const listActions: ListActions = {
    open: (m) => go(hrefOf(folder, { mail: m.id })),
    hrefOf: (m) => (placeOf(m) === "draft" ? null : hrefOf(folder, { mail: m.id })),
    trash,
    setRead,
    restore: restoreMails,
    forever: (ids) => setForever(ids),
    edit: editDraft,
    refresh: () => {
      setRefreshing(true);
      window.setTimeout(() => setRefreshing(false), 500);
    },
    compose: startCompose,
  };
  const readerActions: ReaderActions = {
    hrefOf: (m) => hrefOf(folder, { mail: m.id }),
    backHref: listHref,
    trash,
    setRead,
    restore: restoreMails,
    forever: (ids) => setForever(ids),
    send: (form) => send(form, null),
    saveTemplate: saveTemplateOf,
    createGroup: toCreateGroup,
  };

  // The Figma counts Inbox only: how many mails it holds (unread ones are in the brand ink in the list).
  const inboxCount = inPlace(mails, "inbox").length;
  const unread = unreadOf(mails);

  const openTemplate = templateId && templateId !== "new" ? (templates.find((t) => t.id === templateId) ?? null) : null;

  let body: React.ReactNode;
  if (folder === "template") {
    body =
      templateId === "new" || openTemplate ? (
        <TemplateView
          key={templateId}
          template={openTemplate}
          others={templates.filter((t) => t.id !== openTemplate?.id)}
          backHref={hrefOf("template")}
          onSave={(f) => {
            const before = store;
            const id =
              openTemplate?.id ??
              nextIdOf(
                templates.map((t) => t.id),
                "tpl-",
              );
            const t: Template = {
              ...(openTemplate ?? { banner: null, sample: false }),
              id,
              name: f.name.trim(),
              subject: f.subject.trim(),
              body: f.body,
              files: f.files,
              updatedAt: Date.now(),
            };
            if (!update((s) => withTemplate(s, t))) return;
            toast(openTemplate ? "Template updated." : `Template ${t.name} saved.`, () => restore(before));
            go(hrefOf("template"));
          }}
          onDelete={() => {
            if (!openTemplate) return;
            const name = openTemplate.name;
            change(
              (s) => withoutTemplate(s, openTemplate.id),
              `Template ${name} deleted.`,
              () => go(hrefOf("template")),
            );
          }}
        />
      ) : templateId ? (
        <Missing what="template" backHref={hrefOf("template")} />
      ) : (
        <TemplatesFolder
          templates={templates}
          mails={mails}
          hrefOf={(t) => hrefOf("template", { template: t.id })}
          newHref={hrefOf("template", { template: "new" })}
        />
      );
  } else if (folder === "groups") {
    body = (
      <GroupsFolder
        groups={groups}
        dir={dir}
        createOpen={createGroup}
        onCreateOpen={setCreateGroup}
        onSave={(id, f) => {
          const old = id ? groups.find((g) => g.id === id) : null;
          const gid =
            id ??
            nextIdOf(
              groups.map((g) => g.id),
              "grp-",
            );
          change(
            (s) => withGroup(s, { id: gid, name: f.name, members: f.members, source: null, updatedAt: Date.now(), sample: old?.sample ?? false }),
            old ? `${f.name} updated.` : `Group ${f.name} made.`,
          );
        }}
        onDelete={(g) => change((s) => withoutGroup(s, g.id), "Group deleted.")}
      />
    );
  } else if (mailId) {
    const reader = openMail ? (
      <MailReader
        mail={openMail}
        list={rows.some((m) => m.id === openMail.id) ? rows : inPlace(mails, placeOf(openMail))}
        actions={readerActions}
        dir={dir}
        groups={groups}
        templates={templates}
      />
    ) : (
      <Missing what="mail" backHref={hrefOf(folder)} />
    );
    body =
      openMail && placeOf(openMail) !== "trash" ? (
        <div className="flex flex-col gap-6">
          <MailToolbar place={placeOf(openMail)} filters={filters} onFilters={setFilters} today={box.today} />
          {reader}
        </div>
      ) : (
        reader
      );
  } else if (place) {
    body = (
      <div className="flex flex-col gap-6">
        <MailToolbar place={place} filters={filters} onFilters={setFilters} today={box.today} />
        {refreshing ? (
          <ListSkeleton />
        ) : (
          <MailList
            place={place}
            rows={rows}
            filters={filters}
            onClearFilters={() => setFilters(NO_MAIL_FILTERS)}
            actions={listActions}
            pageResetKey={`${place}|${JSON.stringify(filters)}`}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">{TITLE}</h1>
      <div className="flex flex-col gap-8 xl:flex-row">
        <nav
          aria-label="Mail folders"
          className="flex shrink-0 gap-4 max-md:flex-col xl:w-[232px] xl:flex-col xl:self-stretch xl:rounded-xl xl:border xl:border-solid xl:border-border xl:p-8"
        >
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            iconLeading={<Icon icon={PencilEdit02Icon} size={16} />}
            className={cn("shrink-0 xl:w-full", TAP)}
            onClick={startCompose}
          >
            Compose
          </Button>
          <Divider className="hidden xl:block" />
          <ul className="relative m-0 flex min-w-0 list-none flex-wrap gap-1 p-0 max-md:grid max-md:grid-cols-3 xl:flex-col xl:flex-nowrap xl:gap-4">
            {FOLDERS.map((f) => {
              const on = f === folder;
              const count = f === "inbox" && !mailId ? inboxCount : 0;
              return (
                <li key={f} className="shrink-0">
                  <Link
                    href={hrefOf(f)}
                    scroll={false}
                    aria-current={on ? "page" : undefined}
                    aria-label={f === "inbox" ? `Inbox, ${inboxCount} mails, ${unread} unread` : FOLDER_WORD[f]}
                    className={cn(
                      "flex min-h-[40px] items-center gap-4 rounded-lg px-4 text-md font-medium leading-md outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none",
                      TAP,
                      on ? "bg-bg-brand-subtle text-text-brand" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
                    )}
                  >
                    <Icon icon={FOLDER_ICON[f]} size={20} />
                    <span className="flex-1 whitespace-nowrap">{FOLDER_WORD[f]}</span>
                    {count > 0 && <span className="text-md font-medium leading-md text-text-secondary tabular-nums">{count.toLocaleString("en-US")}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="min-w-0 flex-1">{body}</div>
      </div>

      {gallery && (
        <TemplateGallery
          templates={templates}
          onClose={() => setGallery(false)}
          onPick={(t) => {
            setGallery(false);
            setComposer({ draftId: null, form: t ? withTemplateApplied(EMPTY_COMPOSE, t, dir) : EMPTY_COMPOSE, mode: "docked" });
          }}
        />
      )}
      {composer && (
        <Composer
          key={composer.draftId ?? "new"}
          state={composer}
          onChange={setComposer}
          onClose={closeComposer}
          dir={dir}
          groups={groups}
          templates={templates}
          onCreateGroup={toCreateGroup}
          onSaveTemplate={(name) => saveTemplateOf(composer.form, name)}
          onSend={() => {
            if (send(composer.form, composer.draftId)) setComposer(null);
          }}
        />
      )}
      <ConfirmDialog
        open={!!forever}
        title={forever && forever.length > 1 ? `Delete ${forever.length} mails forever?` : "Delete this mail forever?"}
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (forever) deleteForever(forever);
          setForever(null);
        }}
        onCancel={() => setForever(null)}
      >
        {forever && forever.length > 1 ? "Are you sure you want to delete these mails forever?" : "Are you sure you want to delete this mail forever?"}
      </ConfirmDialog>
    </>
  );
}

function Missing({ what, backHref }: { what: "mail" | "template"; backHref: string }) {
  return (
    <div className="flex justify-center py-32">
      <StateCard
        tone="empty"
        icon={<Icon icon={what === "mail" ? Mail01Icon : Note01Icon} size={32} />}
        title={what === "mail" ? "This mail isn't here any more" : "This template isn't here any more"}
        body={what === "mail" ? "It may have been deleted forever." : "It may have been deleted."}
        action={
          <Link href={backHref} scroll={false} className={buttonVariants({ hierarchy: "secondary", size: "md" })}>
            {what === "mail" ? "Back to the folder" : "Back to Templates"}
          </Link>
        }
      />
    </div>
  );
}
