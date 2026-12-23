"use client";

// The Super Admin's profile. What it holds and why it departs from the Figma's portfolio frame is said in
// lib/admin/admin-account.ts. The page: who they are (photo, name, designation, Edit
// Profile), About Me, how to reach them, and Recent Activity. Sizes are Order details' own.
// Edit Profile changes who they are; the sign-in email is changed in Settings, its one place.

import * as React from "react";
import { Avatar, Badge, Button, ModalFrame, Page, PageHeader, Skeleton, TextInput, Textarea } from "@/components/ideeza";
import { DataTable, Pager, Panel, usePaged, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  ABOUT_MAX,
  DESIGNATION_MAX,
  LOCATION_MAX,
  MEMBER_SINCE,
  NAME_MAX,
  PHONE_MAX,
  activityOf,
  cleanProfile,
  initialsOf,
  profileProblemsOf,
  sameProfile,
  type AdminAccount,
  type AdminAct,
  type AdminProfile,
} from "@/lib/admin/admin-account";
import { postsOf } from "@/lib/admin/investor-news";
import { sendsOf } from "@/lib/admin/documents";
import { INVESTOR_DOCS_KEY, investorDocsStoreOf, investorSendsOf, type InvestorType } from "@/lib/admin/investor-documents";
import { dayWords, momentWords } from "@/lib/admin/journal";
import { resizePhoto } from "@/lib/people/photo-store";
import { useAdminBlog } from "../blog/use-admin-blog";
import { documentsStore, useAdminDocuments } from "../documents/use-admin-documents";
import { useJournal } from "../finance/journal/use-journal";
import { useNow, useToday } from "../members/use-members";
import { useAdminNews } from "../news/use-admin-news";
import { AccountField, DialogFoot, STORAGE_FULL, TAP } from "./account-parts";
import { useAdminAccount } from "./use-admin-account";

const useInvestorDocuments = documentsStore<InvestorType>(INVESTOR_DOCS_KEY, investorDocsStoreOf);

export function AdminProfilePage() {
  return (
    <PostToastProvider>
      <Page>
        <Profile />
      </Page>
    </PostToastProvider>
  );
}

function useActivity(): AdminAct[] | null {
  const journal = useJournal();
  const blog = useAdminBlog();
  const news = useAdminNews();
  const documents = useAdminDocuments();
  const investorDocuments = useInvestorDocuments();
  const today = useToday();
  const now = useNow();
  return React.useMemo(() => {
    if (!journal.entries || !blog.rows || !news.store || !documents.store || !investorDocuments.store || !today || now === null) return null;
    return activityOf({ journal: journal.entries, blogs: blog.rows, news: postsOf(news.store), sends: sendsOf(documents.store), investorSends: investorSendsOf(investorDocuments.store, today) }, now);
  }, [journal.entries, blog.rows, news.store, documents.store, investorDocuments.store, today, now]);
}

const COLUMNS: readonly Column<AdminAct>[] = [
  { key: "what", label: "Activity", cell: (a) => a.words },
  { key: "where", label: "Page", cell: (a) => a.section },
  { key: "when", label: "Date & Time", cell: (a) => <span className="whitespace-nowrap">{momentWords(a.at)}</span> },
];

function Profile() {
  const { store, update, restore } = useAdminAccount();
  const acts = useActivity();
  const paged = usePaged(acts ?? [], "all");
  const toast = usePostToast();
  const [editing, setEditing] = React.useState(false);

  const header = <PageHeader title="Profile" meta={<Badge tone="neutral">Sample profile</Badge>} />;
  if (!store) return <Loading header={header} />;
  const p = store.profile;

  const save = (next: AdminProfile) => {
    const before: AdminAccount = store;
    if (!update((a) => ({ ...a, profile: cleanProfile(next) }))) return false;
    setEditing(false);
    toast("Profile updated", () => restore(before));
    return true;
  };

  return (
    <>
      {header}
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <Panel>
          <div className="flex flex-col items-start gap-8 [@container(min-width:480px)]:flex-row [@container(min-width:480px)]:items-center">
            <Avatar initials={initialsOf(p.name)} src={p.photo ?? undefined} size="xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h2 className="m-0 text-xl font-semibold leading-xl text-text-primary [overflow-wrap:anywhere]">{p.name}</h2>
                <Badge tone="brand">Super Admin</Badge>
              </div>
              <p className="m-0 text-md leading-md text-text-secondary [overflow-wrap:anywhere]">{p.designation}</p>
            </div>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setEditing(true)}>
              Edit Profile
            </Button>
          </div>
        </Panel>

        <Panel title="About Me">
          <p className="m-0 max-w-[72ch] whitespace-pre-line text-md leading-md text-text-secondary [overflow-wrap:anywhere]">
            {p.about || "Nothing written yet."}
          </p>
        </Panel>
        <Panel title="Contact">
          <dl className="m-0 grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2 [@container(min-width:960px)]:grid-cols-4">
            <Fact label="Email">{store.email}</Fact>
            <Fact label="Phone">{p.phone || "Not added"}</Fact>
            <Fact label="Location">{p.location || "Not added"}</Fact>
            <Fact label="Member Since">{dayWords(MEMBER_SINCE)}</Fact>
          </dl>
        </Panel>
        <section aria-labelledby="recent-activity" className="flex min-w-0 flex-col gap-6">
          <h2 id="recent-activity" className="m-0 text-xl font-semibold leading-xl text-text-primary">
            Recent Activity
          </h2>
          {!acts ? (
            <Skeleton className="h-[320px] w-full rounded-xl" />
          ) : (
            <>
              <DataTable
                caption="Recent activity"
                columns={COLUMNS}
                rows={paged.pageRows}
                rowKey={(a) => a.id}
                hrefOf={(a) => a.href}
                rowLabel={(a) => a.words}
              />
              <Pager page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} />
            </>
          )}
        </section>
      </div>
      {editing && <EditProfile profile={p} onSave={save} onClose={() => setEditing(false)} />}
    </>
  );
}

/** A label over its value, at Order details' sizes. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm leading-sm text-text-secondary">{label}</dt>
      <dd className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Loading({ header }: { header: React.ReactNode }) {
  return (
    <>
      {header}
      <div role="status" aria-label="Loading the profile" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-xl" />
        <Skeleton className="h-[320px] w-full rounded-xl" />
      </div>
    </>
  );
}

const dataUrlOf = (blob: Blob) =>
  new Promise<string | null>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === "string" ? r.result : null);
    r.onerror = () => resolve(null);
    r.readAsDataURL(blob);
  });

function EditProfile({ profile, onSave, onClose }: { profile: AdminProfile; onSave: (p: AdminProfile) => boolean; onClose: () => void }) {
  const id = React.useId();
  const [f, setF] = React.useState(profile);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const problems = profileProblemsOf(f);
  const held = sameProfile(f, profile) ? "Nothing changed yet." : (Object.values(problems)[0] ?? null);
  const set = (patch: Partial<AdminProfile>) => {
    setFailed(false);
    setF((x) => ({ ...x, ...patch }));
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const blob = await resizePhoto(file);
    const url = blob && (await dataUrlOf(blob));
    if (!url) return setPhotoError("Choose a JPG or PNG up to 10 MB.");
    setPhotoError(null);
    set({ photo: url });
  };

  const save = () => {
    setTried(true);
    const first = (["name", "designation", "phone"] as const).find((k) => problems[k]);
    if (first) return document.getElementById(`${id}-${first}`)?.focus();
    if (held) return;
    if (!onSave(f)) setFailed(true);
  };

  const input = (key: "name" | "designation" | "phone" | "location", label: string, max: number, type = "text") => {
    const error = tried && key !== "location" ? problems[key] : undefined;
    return (
      <AccountField id={`${id}-${key}`} label={label} error={error}>
        <TextInput
          id={`${id}-${key}`}
          type={type}
          size="lg"
          value={f[key]}
          maxLength={max}
          invalid={!!error}
          aria-describedby={error ? `${id}-${key}-error` : undefined}
          onValueChange={(v) => set({ [key]: v })}
          className={TAP}
        />
      </AccountField>
    );
  };

  return (
    <ModalFrame
      open
      sheet
      size="sm"
      title="Edit Profile"
      onClose={onClose}
      footer={<DialogFoot onCancel={onClose} action="Save Information" onAction={save} held={held} failed={failed ? STORAGE_FULL : null} />}
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-8">
            <Avatar initials={initialsOf(f.name) || "SA"} src={f.photo ?? undefined} size="xl" />
            <div className="flex flex-wrap gap-4">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => fileRef.current?.click()}>
                Upload photo
              </Button>
              {f.photo && (
                <Button type="button" hierarchy="ghost" size="md" className={TAP} onClick={() => set({ photo: null })}>
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          {photoError && (
            <p role="alert" className="m-0 text-sm leading-sm text-text-error">
              {photoError}
            </p>
          )}
        </div>
        {input("name", "Name", NAME_MAX)}
        {input("designation", "Designation", DESIGNATION_MAX)}
        {input("phone", "Phone", PHONE_MAX, "tel")}
        {input("location", "Location", LOCATION_MAX)}
        <AccountField id={`${id}-about`} label="About Me">
          <Textarea id={`${id}-about`} rows={5} maxLength={ABOUT_MAX} value={f.about} onValueChange={(about) => set({ about })} />
        </AccountField>
      </div>
    </ModalFrame>
  );
}
