import { getApiBaseUrl } from "@/lib/config";

export interface FollowUpRequestInput {
  email: string;
  name?: string;
  businessName?: string;
  message?: string;
  auditId?: string;
  consent: true;
}

export async function submitFollowUpRequest(input: FollowUpRequestInput): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email,
        name: input.name || undefined,
        businessName: input.businessName || undefined,
        message: input.message || undefined,
        audit: input.auditId,
        consent: input.consent,
      }),
    });
  } catch {
    throw new Error("Could not reach the server. Your audit is unchanged; please try again.");
  }

  if (response.ok) return;

  if (response.status === 429) {
    throw new Error("Too many requests from this connection. Please try again in a few minutes.");
  }
  if (response.status === 400) {
    throw new Error("Please check your email address and details, then try again.");
  }
  if (response.status === 404) {
    throw new Error("This audit could not be found. Run a new audit and try again.");
  }
  throw new Error("We could not send your request right now. Please try again shortly.");
}
