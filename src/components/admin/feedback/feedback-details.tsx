"use client";

// Feedback Details (Figma 1819:13411 › Feedback Details popup and See attachment): a DS ModalFrame over
// the list (a bottom sheet on a phone), opened by ?feedback=<id> so Back closes it, ✕ only, as drawn.
// One card holds who sent it (DS Avatar with their name, and User, Freelancer or Manufacturer under it),
// the Figma's facts in its order — User Type, Category, Title, Page Name, Priority, Status — then the
// Description and the Attachment with its count; a picture opens the full-size viewer (Users › Reports'
// FileViewer: ← → between pictures with a count, ✕ and Escape close). A report kept before its words
// were kept says so in place of the description.

import * as React from "react";
import { AvatarLabelGroup, Badge, ModalFrame } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { CATEGORY_WORD, STATUS_WORD, USER_TYPE_WORD, pageWords, priorityWords, senderLine, type Feedback } from "@/lib/admin/feedback";
import { FileTiles, FileViewer } from "../reports/report-parts";

function Sender({ f }: { f: Feedback }) {
  if (!f.sender) return <p className="m-0 text-md leading-md text-text-secondary">{senderLine(f)}</p>;
  return <AvatarLabelGroup size="md" initials={f.sender.initials} color={f.sender.color ?? undefined} name={f.sender.name} supporting={senderLine(f)} className="min-w-0" />;
}

export function FeedbackDetails({ f, covered, onClose }: { f: Feedback; covered?: boolean; onClose: () => void }) {
  const [viewer, setViewer] = React.useState<number | null>(null);
  const label = `Attachment of “${f.title}”`;
  return (
    <>
      <ModalFrame open onClose={onClose} covered={covered || viewer !== null} title="Feedback Details" size="sm" sheet>
        <div className="flex flex-col gap-8 rounded-xl border border-solid border-border p-8">
          <Sender f={f} />
          <Facts
            rows={[
              ["User Type", USER_TYPE_WORD[f.userType]],
              ["Category", CATEGORY_WORD[f.kind]],
              ["Title", <span key="t" className="[overflow-wrap:anywhere]">{f.title}</span>],
              ["Page Name", <span key="p" className="[overflow-wrap:anywhere]">{pageWords(f)}</span>],
              ["Priority", priorityWords(f)],
              ["Status", STATUS_WORD[f.status]],
            ]}
          />
          <section aria-label="Description" className="flex flex-col gap-3">
            <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Description:</h3>
            {f.details ? (
              <p className="m-0 whitespace-pre-wrap text-md leading-md text-text-primary [overflow-wrap:anywhere]">{f.details}</p>
            ) : (
              <p className="m-0 text-md leading-md text-text-tertiary">Sent before this browser kept a report’s words. Only its title and reference were kept.</p>
            )}
          </section>
          <section aria-label="Attachment" className="flex flex-col gap-4">
            <h3 className="m-0 flex items-center gap-3 text-md font-semibold leading-md text-text-primary">
              Attachment:
              {f.images.length > 0 && <Badge tone="brand-solid">{f.images.length}</Badge>}
            </h3>
            <FileTiles files={f.images} onOpen={setViewer} label={label} />
          </section>
        </div>
      </ModalFrame>
      {viewer !== null && <FileViewer files={f.images} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} label={label} />}
    </>
  );
}
