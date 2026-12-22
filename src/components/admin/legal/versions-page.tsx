"use client";

// Legal › an agreement's Version List (Figma Super Admin V2 › Legal › "Terms & condition", frames 6–11):
// the page header is the agreement's name; under it the breadcrumb "Legal Agreements List › Version List"
// and + Create Latest Version, then a bordered row per version, newest first — its name ("v1.4.0") and ⋮
// Edit (Edit Version). No version yet = the DS state card "No versions yet" with Create Latest Version;
// every change is said in a toast with Undo. Version names are in one form and never repeated (the
// Figma's "V 1. 3. 0" twice); the Figma's empty second breadcrumb is left out. Prototype only:
// lib/admin/legal.ts.

import * as React from "react";
import Link from "next/link";
import { LegalDocument01Icon, MoreVerticalIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Menu, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { agreementOf, agreementsOf, versionsOf, withVersion, type Version } from "@/lib/admin/legal";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { TAP } from "../stories/story-parts";
import { LEGAL_HREF } from "./legal-parts";
import { useLegal } from "./use-legal";
import { VersionDialog } from "./version-dialog";

export function VersionsPage({ agreementId }: { agreementId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <Versions agreementId={agreementId} />
      </Page>
    </PostToastProvider>
  );
}

const META = <Badge tone="neutral">Sample versions</Badge>;
const TRAIL = <Breadcrumb trail={[{ label: "Legal Agreements List", href: LEGAL_HREF }, { label: "Version List" }]} />;

function Versions({ agreementId }: { agreementId: string }) {
  const { store, update, restore } = useLegal();
  const today = useToday();
  const toast = usePostToast();
  const [dialog, setDialog] = React.useState<{ editing: Version | null } | null>(null);

  if (!store || !today) return <Loading />;
  const agreement = agreementOf(agreementsOf(store), agreementId);
  if (!agreement) {
    return (
      <>
        <PageHeader title="Version List" />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={LegalDocument01Icon} size={32} />}
            title="We can't find this agreement"
            body="The link may be incomplete."
            titleAs="p"
            action={
              <Link href={LEGAL_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
                Back to Legal
              </Link>
            }
          />
        </div>
      </>
    );
  }
  const versions = versionsOf(store, agreement.id);

  const createButton = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      className={TAP}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      onClick={() => setDialog({ editing: null })}
    >
      Create Latest Version
    </Button>
  );

  return (
    <>
      <PageHeader title={agreement.name} meta={META} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          {TRAIL}
          {versions.length > 0 && createButton}
        </div>
        {versions.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={LegalDocument01Icon} size={32} />}
              title="No versions yet"
              body={`Create the first version of the ${agreement.name}: its points and its PDF.`}
              action={createButton}
            />
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface p-8 max-md:p-4">
            {versions.map((v) => (
              <li key={v.id} className="flex min-h-24 items-center gap-6 rounded-lg border border-solid border-border bg-bg-surface py-4 pl-6 pr-4">
                <span className="min-w-0 flex-1 text-md leading-md text-text-primary">{v.name}</span>
                <Menu
                  label={`Manage ${v.name}`}
                  items={[{ id: "edit", label: "Edit", onSelect: () => setDialog({ editing: v }) }]}
                  align="end"
                  trigger={(props) => (
                    <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label={`More for ${v.name}`} icon={<Icon icon={MoreVerticalIcon} size={16} />} />
                  )}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {dialog && (
        <VersionDialog
          agreementId={agreement.id}
          versions={versions}
          editing={dialog.editing}
          today={today}
          onCancel={() => setDialog(null)}
          onSave={(v) => {
            const before = store;
            if (!update((s) => withVersion(s, v))) return false;
            setDialog(null);
            toast(dialog.editing ? `${v.name} updated.` : `${v.name} created. It is the latest version now.`, () => restore(before));
            return true;
          }}
        />
      )}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title="Version List" meta={META} />
      <div aria-busy="true" aria-label="Loading the versions" className="flex flex-col gap-4 rounded-xl border border-solid border-border-subtle p-8">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg" />
        ))}
      </div>
    </>
  );
}
