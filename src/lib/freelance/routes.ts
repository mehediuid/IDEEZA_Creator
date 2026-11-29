// Every freelance address. Pure.

import { freelancerPersonId } from "./people";

export const FREELANCE_HREF = "/freelance";
export const NEW_JOB_HREF = "/freelance/jobs/new";
export const ORDERS_HREF = "/freelance/orders";
export const PAYMENTS_HREF = "/freelance/payments";

export const jobHref = (id: string): string => `/freelance/jobs/${encodeURIComponent(id)}`;
/** Post a Job with the job filled in; `review` opens it on Review & Post (a Draft, X8). */
export const editJobHref = (id: string, review = false): string => `${jobHref(id)}/edit${review ? "?step=review" : ""}`;
export const browseHref = (jobId: string): string => `${jobHref(jobId)}/freelancers`;
/** A freelancer's profile, seen from a job, so Message and Hire are about that job (plan SvLA8d9dXxoBGBi3gGNPuS, D3). */
export const freelancerProfileHref = (jobId: string, freelancerId: string): string => `${browseHref(jobId)}/${encodeURIComponent(freelancerId)}`;
export const proposalHref = (jobId: string, proposalId: string): string => `${jobHref(jobId)}/proposals/${encodeURIComponent(proposalId)}`;
/** The payment page for hiring from a proposal. */
export const hireHref = (jobId: string, proposalId: string): string => `${jobHref(jobId)}/hire/${encodeURIComponent(proposalId)}`;
/** The payment page for an accepted direct offer. */
export const offerPayHref = (jobId: string): string => `${jobHref(jobId)}/offer`;

export const orderHref = (id: string): string => `${ORDERS_HREF}/${encodeURIComponent(id)}`;
export const orderDetailsHref = (id: string): string => `${orderHref(id)}/details`;

/** A conversation with a freelancer about a job (Messages' job subject). */
export const freelancerMessageHref = (freelancerId: string, jobId: string): string =>
  `/messages/new?to=${encodeURIComponent(freelancerPersonId(freelancerId))}&job=${encodeURIComponent(jobId)}`;

