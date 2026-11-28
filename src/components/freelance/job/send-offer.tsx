"use client";

// Send Offer (plan E02–E06): Hire on a Browse Freelancers card offers the job's own terms —
// Fixed = the job's Max Budget, Hourly = the person's own rate, Milestone = the job's milestones
// (E04, F28) — with the note in the job's pay-type words, the rows, the fee box, and Cancel ·
// Send Offer (F25: the button names what happens). Once sent, "Offer sent to <name>" with Job ·
// Offer · Expires and Back to Job Details.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, ModalFrame } from "@/components/ideeza";
import { FeeBox } from "@/components/freelance/kit";
import { PAY_LABEL, durationLabel } from "@/lib/freelance/catalog";
import { milestoneCount, offerMoneyRow, offerNote, offerSentLine } from "@/lib/freelance/job-view";
import { dateText, offerTermsOf } from "@/lib/freelance/money";
import { jobHref } from "@/lib/freelance/routes";
import { sendOffer } from "@/lib/freelance/rules";
import { changeFreelance } from "@/lib/freelance/store";
import type { Freelancer, Job, Offer } from "@/lib/freelance/types";
import { SuccessBadge, TAP, TermRows } from "./parts";

export function SendOfferDialog({ job, freelancer, onClose, onSent }: { job: Job; freelancer: Freelancer; onClose: () => void; onSent: (offer: Offer) => void }) {
  const [error, setError] = React.useState<string | null>(null);
  const terms = offerTermsOf(job, freelancer);
  const rows: [string, string][] = [
    ["Freelancer", freelancer.name],
    ["Job", job.title],
    ["Payment type", PAY_LABEL[job.payType]],
    offerMoneyRow(terms),
    job.payType === "milestone" ? ["Milestones", String(milestoneCount(terms))] : ["Duration", durationLabel(job.duration)],
  ];

  const send = () => {
    const r = changeFreelance((d) => sendOffer(d, job.id, freelancer.id, Date.now()));
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    const offer = r.data.jobs.find((j) => j.id === job.id)?.offers.at(-1);
    if (offer) onSent(offer);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Send Offer"
      size="sm"
      sheet
      footer={
        <div className="grid w-full grid-cols-2 gap-6">
          <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="lg" className={TAP} onClick={send}>
            Send Offer
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-10">
        <Banner tone="info">{offerNote(job.payType, freelancer.name)}</Banner>
        <TermRows rows={rows} />
        <FeeBox terms={terms} />
        {error && <Banner tone="error">{error}</Banner>}
      </div>
    </ModalFrame>
  );
}

export function OfferSentDialog({ job, freelancer, offer, onClose }: { job: Job; freelancer: Freelancer; offer: Offer; onClose: () => void }) {
  const router = useRouter();
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={`Offer sent to ${freelancer.name}`}
      description={`${freelancer.name} has 3 days to accept or decline. Nothing is charged until they accept.`}
      size="xs"
      sheet
      icon={<SuccessBadge />}
      footer={
        <Button type="button" hierarchy="primary" size="lg" className={`w-full ${TAP}`} onClick={() => router.push(jobHref(job.id))}>
          Back to Job Details
        </Button>
      }
    >
      <TermRows
        className="rounded-lg bg-bg-subtle px-8 py-6"
        rows={[
          ["Job", job.title],
          ["Offer", offerSentLine(offer.terms)],
          ["Expires", dateText(offer.expiresAt)],
        ]}
      />
    </ModalFrame>
  );
}
