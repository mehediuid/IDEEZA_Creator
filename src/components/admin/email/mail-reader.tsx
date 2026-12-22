"use client";

// One mail open (Figma a12–a17, b05, a27–a30): from a 1280 px page the folder's mails stay beside it in
// a panel under "← Emails" (a card each: person or group mark, name, day, subject, two lines of the words;
// the open one lit); narrower, the mail alone with "← Emails". An open Trash mail is alone at every width,
// its bar "← | Move to … · Delete Permanently" (a27), with no reply or ⋮.
// - The bar: Mark as unread (Inbox) and Delete, and where it sits in the folder, "3 of 18" (the Figma's
//   "1–15 of 2,619" names a page; a mail's place reads plainer), with ‹ › to the mail before and after.
// - The subject with the folder's tag (Inbox, Sent, Draft in the brand; in Trash the folder's own colour).
// - The Figma's two lines: who the mail is with — the sender of a received mail, whom IDEEZA wrote to —
//   then "[Group] ▾" (its member addresses) or their <address>; the day | time, Reply and ⋮ Reply · Forward
//   · Delete at the right. Under it "From" support@ideeza.com on a mail IDEEZA sent, and "To"
//   support@ideeza.com on one it received (the Figma's "From ideeza@contact.com" on a received mail).
// - The words (read only), a hairline, "Attachments", and Reply and Forward, which open their box under
//   the mail (a16, a17).

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  Delete02Icon,
  FolderExportIcon,
  InboxUnreadIcon,
  MailReply01Icon,
  MailSend01Icon,
  MoreVerticalIcon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Divider, IconButton, Menu, buttonVariants, iconButtonVariants } from "@/components/ideeza";
import {
  FOLDER_WORD,
  SUPPORT,
  attachmentsWords,
  dayWords,
  forwardFormOf,
  momentWords,
  moveBackWords,
  nameOf,
  placeOf,
  replyFormOf,
  subjectWords,
  textOf,
  type ComposeForm,
  type Directory,
  type Group,
  type Mail,
  type Template,
} from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { BoxTag, FileGrid, TAP, TAP_SQUARE, TipIcon } from "./email-parts";
import { MailBody } from "./mail-editor";
import { MailForm } from "./mail-form";

export type ReaderActions = {
  hrefOf: (m: Mail) => string;
  backHref: string;
  trash: (ids: string[]) => void;
  setRead: (ids: string[], read: boolean) => void;
  restore: (ids: string[]) => void;
  forever: (ids: string[]) => void;
  /** Sends a reply or forward; false when it couldn't go. */
  send: (form: ComposeForm) => boolean;
  saveTemplate: (form: ComposeForm, name: string) => void;
  createGroup: () => void;
};

export function MailReader({
  mail,
  list,
  actions,
  dir,
  groups,
  templates,
}: {
  mail: Mail;
  /** The folder's mails as the list shows them (search and filter kept). */
  list: readonly Mail[];
  actions: ReaderActions;
  dir: Directory;
  groups: readonly Group[];
  templates: readonly Template[];
}) {
  const place = placeOf(mail);
  const at = list.findIndex((m) => m.id === mail.id);
  const prev = at > 0 ? list[at - 1] : null;
  const next = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
  const [box, setBox] = React.useState<{ variant: "reply" | "forward"; form: ComposeForm } | null>(null);
  const [membersOpen, setMembersOpen] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  // A new mail opened: its words read from the top, the box closed.
  const [shown, setShown] = React.useState(mail.id);
  if (shown !== mail.id) {
    setShown(mail.id);
    setBox(null);
    setMembersOpen(false);
  }
  React.useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [mail.id]);

  const open = (variant: "reply" | "forward") => setBox({ variant, form: variant === "reply" ? replyFormOf(mail) : forwardFormOf(mail) });
  const replyTo =
    mail.box === "inbox" ? `${mail.from.name} (${mail.from.email})` : mail.group ? mail.group.name : mail.to.map((t) => `${t.name} (${t.email})`).join(", ");

  const menu = (
    <Menu
      label="Mail actions"
      align="end"
      items={[
        { id: "reply", label: "Reply", icon: <Icon icon={MailReply01Icon} size={16} />, onSelect: () => open("reply") },
        { id: "forward", label: "Forward", icon: <Icon icon={MailSend01Icon} size={16} />, onSelect: () => open("forward") },
        { id: "delete", label: "Delete", icon: <Icon icon={Delete02Icon} size={16} />, danger: true, onSelect: () => actions.trash([mail.id]) },
      ]}
      trigger={(p) => (
        <IconButton
          {...p}
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label="Mail actions"
          icon={<Icon icon={MoreVerticalIcon} size={16} />}
          className={cn("text-text-secondary hover:text-text-primary", TAP_SQUARE)}
        />
      )}
    />
  );

  const trash = place === "trash";
  // The Figma's two lines: who the mail is with (a group with its ▾ member list, else their <address>),
  // then where it came from: "From" IDEEZA on a mail IDEEZA sent; "To" IDEEZA on one it received.
  const person = mail.box === "inbox" ? mail.from : (mail.to[0] ?? null);
  const personWords = mail.box === "inbox" ? mail.from.name : mail.to.length > 1 ? mail.to.map((t) => t.name).join(", ") : (person?.name ?? null);

  return (
    <div className="flex min-w-0 gap-8">
      {/* From a 1280 px page: the folder beside the open mail (Inbox, Sent, Draft; an open Trash mail is alone, a27). */}
      {!trash && (
        <aside
          aria-label={`${FOLDER_WORD[place]}: every mail`}
          className="hidden w-[336px] shrink-0 flex-col gap-4 rounded-xl border border-solid border-border p-8 xl:flex"
        >
          <Link href={actions.backHref} scroll={false} className={cn(buttonVariants({ hierarchy: "ghost", size: "md" }), "w-fit px-2", TAP)}>
            <Icon icon={ArrowLeft02Icon} size={16} />
            Emails
          </Link>
          <ul className="relative m-0 flex max-h-[calc(100dvh-280px)] list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
            {list.map((m) => {
              const on = m.id === mail.id;
              const unread = m.box === "inbox" && !m.read;
              return (
                <li key={m.id}>
                  <Link
                    href={actions.hrefOf(m)}
                    scroll={false}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "flex gap-4 rounded-xl p-8 outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none",
                      on ? "bg-bg-brand-subtle" : "hover:bg-bg-subtle",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn("inline-flex size-[24px] shrink-0 items-center justify-center rounded-md bg-bg-subtle", on || unread ? "text-text-brand" : "text-text-secondary")}
                    >
                      <Icon icon={m.group ? UserGroupIcon : UserIcon} size={16} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("min-w-0 flex-1 truncate text-md font-semibold leading-md", unread ? "text-text-brand" : "text-text-primary")}>
                          {nameOf(m)}
                        </span>
                        <span className={cn("shrink-0 text-sm leading-sm tabular-nums", on ? "text-text-secondary" : "text-text-tertiary")}>{dayWords(m.at)}</span>
                      </span>
                      <span className={cn("truncate text-md font-medium leading-md", unread ? "text-text-brand" : "text-text-primary")}>{subjectWords(m.subject)}</span>
                      <span className="line-clamp-2 text-md leading-md text-text-tertiary">{textOf(m.body) || attachmentsWords(m.files.length)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
      )}

      <article aria-labelledby="mail-subject" className="flex min-w-0 flex-1 flex-col rounded-xl border border-solid border-border">
        <div className="flex flex-wrap items-center gap-2 border-0 border-b border-solid border-border-subtle px-4 py-2 md:px-8">
          {trash ? (
            <>
              <Link
                href={actions.backHref}
                scroll={false}
                aria-label="Back to Trash"
                className={cn(iconButtonVariants({ hierarchy: "ghost", size: "md" }), "text-text-secondary hover:text-text-primary", TAP_SQUARE)}
              >
                <Icon icon={ArrowLeft02Icon} size={20} />
              </Link>
              <Divider orientation="vertical" className="mx-2 h-[20px]" />
              <TipIcon icon={FolderExportIcon} label={moveBackWords(mail)} onClick={() => actions.restore([mail.id])} size="md" side="bottom" />
              <TipIcon icon={Delete02Icon} label="Delete Permanently" onClick={() => actions.forever([mail.id])} size="md" side="bottom" />
            </>
          ) : (
            <>
              <Link href={actions.backHref} scroll={false} className={cn(buttonVariants({ hierarchy: "ghost", size: "md" }), "mr-2 px-2 xl:hidden", TAP)}>
                <Icon icon={ArrowLeft02Icon} size={16} />
                Emails
              </Link>
              {mail.box === "inbox" && (
                <TipIcon icon={InboxUnreadIcon} label="Mark as unread" onClick={() => actions.setRead([mail.id], false)} size="md" side="bottom" />
              )}
              <TipIcon icon={Delete02Icon} label="Delete" onClick={() => actions.trash([mail.id])} size="md" side="bottom" />
            </>
          )}
          {at >= 0 && (
            <span className="ml-auto flex items-center gap-1">
              <span className="pr-2 text-sm leading-sm text-text-tertiary tabular-nums">
                {at + 1} of {list.length.toLocaleString("en-US")}
              </span>
              <NavLink href={prev ? actions.hrefOf(prev) : null} label="Newer mail" icon={ArrowLeft01Icon} />
              <NavLink href={next ? actions.hrefOf(next) : null} label="Older mail" icon={ArrowRight01Icon} />
            </span>
          )}
        </div>

        <div className="flex flex-col gap-8 px-4 py-8 md:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="mail-subject" ref={headingRef} tabIndex={-1} className="m-0 min-w-0 text-2xl font-medium leading-2xl text-text-primary outline-none">
              {trash && !mail.subject.trim() ? "{No Subject}" : subjectWords(mail.subject)}
            </h2>
            {trash ? <BoxTag box={mail.box} /> : <Badge tone="brand">{FOLDER_WORD[mail.box]}</Badge>}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
              <p className="m-0 flex min-w-0 flex-[1_1_240px] flex-wrap items-center gap-x-3 gap-y-1 text-md leading-md">
                {personWords && <span className="font-medium text-text-primary">{personWords}</span>}
                {mail.group ? (
                  <Button
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    aria-expanded={membersOpen}
                    aria-label={`${mail.group.name}: ${mail.group.members.length} members`}
                    onClick={() => setMembersOpen((o) => !o)}
                    iconTrailing={<Icon icon={ArrowDown01Icon} size={14} className={cn("transition-transform duration-fast motion-reduce:transition-none", membersOpen && "rotate-180")} />}
                    className={cn("px-2 font-regular tracking-normal text-text-secondary underline hover:text-text-primary", TAP)}
                  >
                    [{mail.group.name}]
                  </Button>
                ) : (
                  person && person.email !== personWords && <span className="break-all text-text-tertiary">&lt;{mail.to.length > 1 ? mail.to.map((t) => t.email).join(", ") : person.email}&gt;</span>
                )}
              </p>
              <span className="flex shrink-0 items-center gap-1">
                <time dateTime={new Date(mail.at).toISOString()} className="pr-2 text-md leading-md text-text-secondary tabular-nums">
                  {momentWords(mail.at)}
                </time>
                {!trash && <TipIcon icon={MailReply01Icon} label="Reply" onClick={() => open("reply")} side="bottom" />}
                {!trash && menu}
              </span>
            </div>
            {membersOpen && mail.group && (
              <ul className="relative m-0 mt-1 flex max-h-[240px] w-fit min-w-[240px] max-w-full list-none flex-col gap-1 overflow-y-auto rounded-lg border border-solid border-border-subtle bg-bg-surface px-4 py-3 shadow-1">
                {mail.group.members.map((e) => (
                  <li key={e} className="min-w-0 shrink-0 truncate text-md leading-md text-text-primary" title={dir.get(e) ?? undefined}>
                    {e}
                  </li>
                ))}
              </ul>
            )}
            <p className="m-0 flex flex-wrap items-baseline gap-x-3 text-md leading-md">
              <span className="font-medium text-text-primary">{mail.box === "inbox" ? "To" : "From"}</span>
              <span className="break-all text-text-tertiary">{mail.box === "inbox" ? SUPPORT.email : mail.from.email}</span>
            </p>
          </div>

          <MailBody html={mail.body} />

          {mail.files.length > 0 && (
            <section aria-label="Attachments" className="flex flex-col gap-4 border-0 border-t border-solid border-border-subtle pt-6">
              <h3 className="m-0 text-lg font-medium leading-lg text-text-primary">Attachments</h3>
              <FileGrid files={mail.files} columns={trash ? 3 : 2} />
            </section>
          )}

          {!trash &&
            (box ? (
              <div className="flex flex-col rounded-lg border border-solid border-border">
                <MailForm
                  variant={box.variant}
                  form={box.form}
                  onChange={(form) => setBox({ ...box, form })}
                  dir={dir}
                  groups={groups}
                  templates={templates}
                  replyTo={replyTo}
                  autoFocusBody={box.variant === "reply"}
                  bodySize="sm"
                  onSend={() => {
                    if (actions.send(box.form)) setBox(null);
                  }}
                  onSaveTemplate={(name) => actions.saveTemplate(box.form, name)}
                  onCreateGroup={actions.createGroup}
                  onDiscard={() => setBox(null)}
                />
              </div>
            ) : (
              <div className="flex flex-wrap gap-4">
                <Button type="button" hierarchy="secondary" size="md" iconLeading={<Icon icon={MailReply01Icon} size={16} />} className={TAP} onClick={() => open("reply")}>
                  Reply
                </Button>
                <Button type="button" hierarchy="secondary" size="md" iconLeading={<Icon icon={MailSend01Icon} size={16} />} className={TAP} onClick={() => open("forward")}>
                  Forward
                </Button>
              </div>
            ))}
        </div>
      </article>
    </div>
  );
}

function NavLink({ href, label, icon }: { href: string | null; label: string; icon: typeof ArrowLeft01Icon }) {
  return href ? (
    <Link href={href} scroll={false} aria-label={label} className={cn(iconButtonVariants({ hierarchy: "ghost", size: "sm" }), "text-text-secondary hover:text-text-primary", TAP_SQUARE)}>
      <Icon icon={icon} size={16} />
    </Link>
  ) : (
    <IconButton type="button" hierarchy="ghost" size="sm" disabled aria-label={`${label}: none`} icon={<Icon icon={icon} size={16} />} className={TAP_SQUARE} />
  );
}
