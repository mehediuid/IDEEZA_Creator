"use client";

// The Super Admin's settings (no Figma: owner 2026-12-22, "as needed"), in the Creator panel's settings
// cards. Three things a super admin sets for themself and nowhere else: how they sign in and where they are
// signed in; which news reaches them in the panel and by email; how the panel looks. Each change saves as it
// is made. Rules that belong to a page stay on it (Members Manage › Settings, Plan & Pricing).

import * as React from "react";
import { Badge, Button, Checkbox, ConfirmDialog, ModalFrame, Page, PageHeader, Segmented, Skeleton, TextInput } from "@/components/ideeza";
import { PasswordInput } from "@/components/auth/auth-parts";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { Panel } from "@/components/freelance/kit";
import { SettingsRow } from "@/components/settings/settings-card";
import { useTheme } from "@/components/theme-provider";
import { deviceOf, keyInFours, newTotpSecret, totpAt, totpMatches } from "@/lib/account/security";
import { passwordProblem } from "@/lib/account/auth";
import {
  NOTICES,
  emailProblem,
  otherDevicesOf,
  withNotice,
  withTwoStep,
  withoutDevices,
  type AdminAccount,
  type Channel,
  type NoticeId,
} from "@/lib/admin/admin-account";
import { dayWords, momentWords } from "@/lib/admin/journal";
import { dayKey } from "@/lib/blog/date-range";
import { useNow } from "../members/use-members";
import { AccountField, DialogFoot, STORAGE_FULL, TAP } from "./account-parts";
import { useAdminAccount } from "./use-admin-account";

const STACK = "[@container(max-width:639px)]:flex-col [@container(max-width:639px)]:items-stretch [@container(max-width:639px)]:gap-4";

export function AdminSettingsPage() {
  return (
    <PostToastProvider>
      <Page>
        <PageHeader title="Settings" />
        <Settings />
      </Page>
    </PostToastProvider>
  );
}

type Open = "email" | "password" | "two-step" | "two-step-off" | "devices" | null;

function Settings() {
  const { store, update, restore } = useAdminAccount();
  const now = useNow();
  const toast = usePostToast();
  const [open, setOpen] = React.useState<Open>(null);
  if (!store || now === null)
    return (
      <div role="status" aria-label="Loading the settings" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[320px] w-full rounded-xl" />
        <Skeleton className="h-[320px] w-full rounded-xl" />
      </div>
    );

  /** Saves a change; its toast takes it back when `undo` is asked for. */
  const change = (fn: (a: AdminAccount) => AdminAccount, words: string, undo = true) => {
    const before = store;
    if (!update(fn)) {
      toast(STORAGE_FULL);
      return false;
    }
    setOpen(null);
    toast(words, undo ? () => restore(before) : undefined);
    return true;
  };

  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <Card title="Sign-in and security">
        <SettingsRow label="Email" help={store.email} control={<RowButton onClick={() => setOpen("email")}>Change</RowButton>} />
        <SettingsRow
          label="Password"
          help={`Changed on ${dayWords(dayKey(store.passwordChangedAt))}`}
          control={<RowButton onClick={() => setOpen("password")}>Change</RowButton>}
        />
        <SettingsRow
          label={
            <span className="flex flex-wrap items-center gap-4">
              2-step sign-in
              <Badge tone={store.twoStep ? "success" : "warning"}>{store.twoStep ? "On" : "Off"}</Badge>
            </span>
          }
          help={store.twoStep ? `On since ${dayWords(dayKey(store.twoStep.since))}` : undefined}
          control={
            store.twoStep ? (
              <RowButton onClick={() => setOpen("two-step-off")}>Turn off</RowButton>
            ) : (
              <RowButton onClick={() => setOpen("two-step")}>Turn on</RowButton>
            )
          }
        />
      </Card>

      <Devices
        account={store}
        now={now}
        onSignOut={(ids, words) => change((a) => withoutDevices(a, ids), words, false)}
        asking={open === "devices"}
        onAsk={(on) => setOpen(on ? "devices" : null)}
      />

      <Card title="Notifications">
        {NOTICES.map((n) => (
          <SettingsRow
            key={n.id}
            label={n.label}
            className={STACK}
            control={
              <div className="flex items-center gap-8">
                {(["panel", "email"] as const).map((c) => (
                  <NoticeBox
                    key={c}
                    id={n.id}
                    channel={c}
                    label={n.label}
                    on={store.notices[n.id][c]}
                    onChange={(on) => void (update((a) => withNotice(a, n.id, c, on)) || toast(STORAGE_FULL))}
                  />
                ))}
              </div>
            }
          />
        ))}
      </Card>

      <Appearance />

      {open === "email" && (
        <EmailDialog
          now={store.email}
          onClose={() => setOpen(null)}
          onSave={(email) => change((a) => ({ ...a, email }), "Email changed")}
        />
      )}
      {open === "password" && (
        <PasswordDialog
          onClose={() => setOpen(null)}
          onSave={() => change((a) => ({ ...a, passwordChangedAt: Date.now() }), "Password changed", false)}
        />
      )}
      {open === "two-step" && (
        <TwoStepDialog
          onClose={() => setOpen(null)}
          onOn={(secret) => update((a) => withTwoStep(a, secret, Date.now()))}
          codes={store.twoStep?.backup.map((b) => b.code) ?? null}
        />
      )}
      <ConfirmDialog
        open={open === "two-step-off"}
        title="Turn off 2-step sign-in?"
        confirmLabel="Turn off"
        onCancel={() => setOpen(null)}
        onConfirm={() => change((a) => ({ ...a, twoStep: null }), "2-step sign-in is off")}
      >
        Anyone with your password could then open this panel. Your backup codes stop working too.
      </ConfirmDialog>
    </div>
  );
}

/** The admin pages' card, with the settings rows in it. */
function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Panel title={title} actions={action}>
      <div className="-my-6 flex flex-col">{children}</div>
    </Panel>
  );
}

function RowButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClick}>
      {children}
    </Button>
  );
}

function NoticeBox({
  id,
  channel,
  label,
  on,
  onChange,
}: {
  id: NoticeId;
  channel: Channel;
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const word = channel === "panel" ? "In the panel" : "Email";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${label}: ${word}`}
      data-notice={`${id}:${channel}`}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-4 rounded-md text-md leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${TAP}`}
    >
      <Checkbox checked={on} decorative />
      {word}
    </button>
  );
}

// ── Where you're signed in ───────────────────────────────────────────────────

const noSubscribe = () => () => {};

function Devices({
  account,
  now,
  onSignOut,
  asking,
  onAsk,
}: {
  account: AdminAccount;
  now: number;
  onSignOut: (ids: string[], words: string) => void;
  asking: boolean;
  onAsk: (on: boolean) => void;
}) {
  const ua = React.useSyncExternalStore(
    noSubscribe,
    () => navigator.userAgent,
    () => "",
  );
  const mine = deviceOf(ua, false);
  const others = otherDevicesOf(account, now);
  return (
    <Card
      title="Where you’re signed in"
      action={others.length > 1 ? <RowButton onClick={() => onAsk(true)}>Sign out everywhere else</RowButton> : undefined}
    >
      <SettingsRow
        label={`${mine.name} · ${mine.app}`}
        help={account.profile.location || undefined}
        control={<Badge tone="success">This device</Badge>}
      />
      {others.map((d) => (
        <SettingsRow
          key={d.id}
          label={`${d.name} · ${d.app}`}
          help={`${d.where} · Last active ${momentWords(d.lastActive)}`}
          control={<RowButton onClick={() => onSignOut([d.id], `Signed out of the ${d.name}`)}>Sign out</RowButton>}
        />
      ))}
      <ConfirmDialog
        open={asking}
        title="Sign out everywhere else?"
        confirmLabel="Sign out"
        onCancel={() => onAsk(false)}
        onConfirm={() =>
          onSignOut(
            others.map((d) => d.id),
            "Signed out everywhere else",
          )
        }
      >
        {`${others.length} other devices will need your password again. You stay signed in here.`}
      </ConfirmDialog>
    </Card>
  );
}

// ── Appearance ───────────────────────────────────────────────────────────────

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match system" },
] as const;
type Theme = (typeof THEMES)[number]["value"];

/** The app's own theme, as the Creator panel's Settings › Appearance sets them. */
function Appearance() {
  const { theme, setTheme } = useTheme();
  return (
    <Card title="Appearance">
      <SettingsRow
        label="Theme"
        className={STACK}
        control={<Segmented label="Theme" size="sm" value={theme as Theme} options={THEMES} onChange={setTheme} />}
      />
    </Card>
  );
}

// ── The dialogs ──────────────────────────────────────────────────────────────

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  return (
    <AccountField id={id} label={label}>
      <PasswordInput id={id} size="lg" value={value} onValueChange={onChange} autoComplete={autoComplete} className={TAP} />
    </AccountField>
  );
}

function EmailDialog({ now, onClose, onSave }: { now: string; onClose: () => void; onSave: (email: string) => boolean }) {
  const id = React.useId();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const wrong = emailProblem(email, now);
  const held = wrong ?? (password ? null : "Enter your password.");
  const save = () => {
    setTried(true);
    if (held) return document.getElementById(wrong ? `${id}-email` : `${id}-password`)?.focus();
    if (!onSave(email.trim().toLowerCase())) setFailed(true);
  };
  return (
    <ModalFrame
      open
      sheet
      size="xs"
      title="Change email"
      onClose={onClose}
      footer={<DialogFoot onCancel={onClose} action="Change email" onAction={save} held={held} failed={failed ? STORAGE_FULL : null} />}
    >
      <div className="flex flex-col gap-8">
        <AccountField id={`${id}-email`} label="New email" error={tried ? wrong : null}>
          <TextInput
            id={`${id}-email`}
            type="email"
            size="lg"
            autoComplete="off"
            value={email}
            invalid={tried && !!wrong}
            onValueChange={setEmail}
            className={TAP}
          />
        </AccountField>
        <PasswordField
          id={`${id}-password`}
          label="Your password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
      </div>
    </ModalFrame>
  );
}

function PasswordDialog({ onClose, onSave }: { onClose: () => void; onSave: () => boolean }) {
  const id = React.useId();
  const [now, setNow] = React.useState("");
  const [next, setNext] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [failed, setFailed] = React.useState(false);
  const held = !now
    ? "Enter your current password."
    : passwordProblem(next) ||
      (next === now ? "Choose a password you don’t use now." : again !== next ? "Type the new password again, the same way." : null);
  const save = () => {
    if (held) return;
    if (!onSave()) setFailed(true);
  };
  return (
    <ModalFrame
      open
      sheet
      size="xs"
      title="Change password"
      onClose={onClose}
      footer={<DialogFoot onCancel={onClose} action="Change password" onAction={save} held={held} failed={failed ? STORAGE_FULL : null} />}
    >
      <div className="flex flex-col gap-8">
        <PasswordField id={`${id}-now`} label="Current password" value={now} onChange={setNow} autoComplete="current-password" />
        <PasswordField id={`${id}-next`} label="New password" value={next} onChange={setNext} autoComplete="new-password" />
        <PasswordField id={`${id}-again`} label="New password again" value={again} onChange={setAgain} autoComplete="new-password" />
      </div>
    </ModalFrame>
  );
}

/** Key → the app's 6-digit code (really checked) → the backup codes, shown once. */
function TwoStepDialog({ onClose, onOn, codes }: { onClose: () => void; onOn: (secret: string) => boolean; codes: string[] | null }) {
  const id = React.useId();
  const toast = usePostToast();
  const [secret] = React.useState(() => newTotpSecret());
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);

  const copy = async (text: string, words: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(words);
    } catch {
      toast("Couldn’t copy it. Select it and copy it yourself.");
    }
  };
  const turnOn = async () => {
    if (code.length !== 6) return;
    if (!(await totpMatches(secret, code, Date.now()))) return setError("That code doesn’t match. Enter the one your app shows now.");
    if (!onOn(secret)) setFailed(true);
  };

  if (codes)
    return (
      <ModalFrame
        open
        sheet
        size="xs"
        title="2-step sign-in is on"
        description="Save these backup codes. Each one signs you in once if you lose your phone."
        onClose={onClose}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-6">
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={TAP}
              onClick={() => copy(codes.join("\n"), "Backup codes copied")}
            >
              Copy codes
            </Button>
            <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={onClose}>
              Done
            </Button>
          </div>
        }
      >
        <ul aria-label="Backup codes" className="m-0 grid list-none grid-cols-2 gap-x-8 gap-y-4 rounded-lg bg-bg-subtle p-8">
          {codes.map((c) => (
            <li key={c} className="font-mono text-md leading-md tabular-nums text-text-primary">
              {c}
            </li>
          ))}
        </ul>
      </ModalFrame>
    );

  return (
    <ModalFrame
      open
      sheet
      size="xs"
      title="Turn on 2-step sign-in"
      description="Add this key to an authenticator app on your phone, then enter the code it shows."
      onClose={onClose}
      footer={
        <DialogFoot
          onCancel={onClose}
          action="Turn on"
          onAction={() => void turnOn()}
          held={code.length === 6 ? null : "Enter the 6-digit code."}
          failed={failed ? STORAGE_FULL : null}
        />
      }
    >
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between gap-6 rounded-lg bg-bg-subtle p-6">
          <span className="font-mono text-md leading-md text-text-primary [overflow-wrap:anywhere]">{keyInFours(secret)}</span>
          <RowButton onClick={() => void copy(secret, "Key copied")}>Copy key</RowButton>
        </div>
        <AccountField id={`${id}-code`} label="6-digit code" error={error}>
          <TextInput
            id={`${id}-code`}
            size="lg"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            invalid={!!error}
            onValueChange={(v) => {
              setError(null);
              setCode(v.replace(/\D/g, ""));
            }}
            className={TAP}
          />
        </AccountField>
        {/* Prototype only: the code an authenticator app would show, for trying this without a phone. */}
        <Button
          type="button"
          hierarchy="ghost"
          size="sm"
          className="self-start"
          onClick={() => void totpAt(secret, Date.now()).then(setCode)}
        >
          Use a sample code
        </Button>
      </div>
    </ModalFrame>
  );
}
