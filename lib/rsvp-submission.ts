export type RsvpAttendance = "attending" | "not_attending" | "maybe";

export function isRsvpAttendance(value: string): value is RsvpAttendance {
  return ["attending", "not_attending", "maybe"].includes(value);
}

export type RsvpRpcParameters = {
  p_invitation_slug: string;
  p_guest_token: string;
  p_attendance: RsvpAttendance;
  p_party_size: number;
  p_message: string;
};

type RsvpRpcResult = {
  data: unknown;
  error: unknown | null;
};

export async function submitRsvpWithRpc(
  invoke: (parameters: RsvpRpcParameters) => Promise<RsvpRpcResult>,
  parameters: RsvpRpcParameters,
): Promise<boolean> {
  const { data, error } = await invoke(parameters);
  return error === null && data === true;
}
