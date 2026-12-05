import crypto from 'node:crypto';

export type SmsDeliveryStatus = 'Pending' | 'Submitted' | 'Delivered' | 'Failed';

export type SmsDispatchMode =
  | 'unconfigured'
  | 'test_mode'
  | 'live_disabled'
  | 'live';

export interface SmsConfigSummary {
  provider: 'msg91';
  configured: boolean;
  mode: SmsDispatchMode;
  testMode: boolean;
  hasVerifiedTestNumber: boolean;
  maskedTestNumber: string | null;
  liveSendEnabled: boolean;
  webhookSecretConfigured: boolean;
  missingRequirements: string[];
}

export interface IncomingSmsRecipient {
  guardianId: string;
  name: string;
  relationship: string;
  phone: string;
  tier: 'Primary' | 'Secondary';
  smsConsent: boolean;
  isDemo?: boolean;
}

export interface TriggerEmergencySmsInput {
  idempotencyKey: string;
  sosSessionId: string;
  userName: string;
  silentMode: boolean;
  triggeredAt: string;
  location: {
    latitude: number | null;
    longitude: number | null;
    address: string | null;
    mapsUrl: string | null;
  };
  recipients: IncomingSmsRecipient[];
}

export interface SmsRecipientStatusRecord {
  guardianId: string;
  guardianName: string;
  relationship: string;
  tier: 'Primary' | 'Secondary';
  phoneMasked: string;
  consentGranted: boolean;
  status: SmsDeliveryStatus;
  targetMode: 'test_number' | 'live' | 'blocked';
  providerRequestId: string | null;
  reason: string;
  updatedAt: string;
}

export interface SmsDispatchRecord {
  dispatchId: string;
  idempotencyKey: string;
  sosSessionId: string;
  provider: 'msg91';
  mode: SmsDispatchMode;
  createdAt: string;
  updatedAt: string;
  smsPreview: string;
  mapsUrl: string | null;
  recipients: SmsRecipientStatusRecord[];
  duplicate?: boolean;
}

// Server-side in-memory stores (scoped cleanly to current Node process)
const dispatchStore = new Map<string, SmsDispatchRecord>();
const idempotencyIndex = new Map<string, string>();
const inFlightKeys = new Map<string, Promise<SmsDispatchRecord>>();
const providerRequestLookup = new Map<
  string,
  { dispatchId: string; guardianId: string }
>();

const MAX_RECORDS = 200;

function pruneOldRecords(): void {
  if (dispatchStore.size <= MAX_RECORDS) return;
  const keys = Array.from(dispatchStore.keys());
  const removeCount = dispatchStore.size - MAX_RECORDS;
  for (let i = 0; i < removeCount; i++) {
    const oldId = keys[i];
    const oldRec = dispatchStore.get(oldId);
    if (oldRec) {
      idempotencyIndex.delete(oldRec.idempotencyKey);
      for (const r of oldRec.recipients) {
        if (r.providerRequestId) {
          providerRequestLookup.delete(r.providerRequestId);
        }
      }
      dispatchStore.delete(oldId);
    }
  }
}

export function normalizePhoneDigits(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    return cleaned.slice(1);
  }
  // If user entered a 10-digit Indian mobile number without country code, prefix 91
  if (cleaned.length === 10 && /^[6-9]\d{9}$/.test(cleaned)) {
    return `91${cleaned}`;
  }
  return cleaned;
}

export function isValidCallablePhone(rawPhone: string): boolean {
  const digits = normalizePhoneDigits(rawPhone);
  return /^\d{10,15}$/.test(digits);
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length <= 4) return '••••';
  return `••••••${digits.slice(-4)}`;
}

export function validateMapsUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return null;
    const allowedHosts = new Set(['www.google.com', 'google.com', 'maps.google.com']);
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getSmsConfigSummary(): SmsConfigSummary {
  const authKey = process.env.MSG91_AUTH_KEY?.trim() || '';
  const senderId = process.env.MSG91_SENDER_ID?.trim() || '';
  const templateId = process.env.MSG91_TEMPLATE_ID?.trim() || '';
  const testMode = process.env.SMS_TEST_MODE?.trim().toLowerCase() === 'true';
  const testNumberRaw = process.env.SMS_VERIFIED_TEST_NUMBER?.trim() || '';
  const hasValidTestNumber = isValidCallablePhone(testNumberRaw);
  const liveSendEnabled =
    process.env.SMS_ALLOW_LIVE_SEND?.trim().toLowerCase() === 'true';
  const webhookSecretConfigured = Boolean(process.env.MSG91_WEBHOOK_SECRET?.trim());

  const missingRequirements: string[] = [];
  if (!authKey) missingRequirements.push('MSG91_AUTH_KEY');
  if (!senderId) missingRequirements.push('MSG91_SENDER_ID');
  if (!templateId) missingRequirements.push('MSG91_TEMPLATE_ID');

  const credentialsPresent = Boolean(authKey && senderId && templateId);

  let mode: SmsDispatchMode = 'unconfigured';
  if (!credentialsPresent) {
    mode = 'unconfigured';
  } else if (testMode) {
    if (!hasValidTestNumber) {
      missingRequirements.push('SMS_VERIFIED_TEST_NUMBER');
    }
    mode = 'test_mode';
  } else if (!liveSendEnabled) {
    missingRequirements.push('SMS_ALLOW_LIVE_SEND=true');
    mode = 'live_disabled';
  } else {
    mode = 'live';
  }

  return {
    provider: 'msg91',
    configured:
      credentialsPresent &&
      ((testMode && hasValidTestNumber) || (!testMode && liveSendEnabled)),
    mode,
    testMode,
    hasVerifiedTestNumber: hasValidTestNumber,
    maskedTestNumber: hasValidTestNumber ? maskPhoneNumber(testNumberRaw) : null,
    liveSendEnabled,
    webhookSecretConfigured,
    missingRequirements,
  };
}

export function buildEmergencySmsPreview(input: {
  userName: string;
  silentMode: boolean;
  triggeredAt: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  mapsUrl: string | null;
}): string {
  const safeName = input.userName.trim().slice(0, 60) || 'SafeHer User';
  const alertType = input.silentMode ? 'Silent SOS Alert' : 'Emergency SOS Alert';
  const locationParts: string[] = [];
  if (input.address) {
    locationParts.push(input.address.slice(0, 140));
  }
  if (input.latitude !== null && input.longitude !== null) {
    locationParts.push(
      `GPS ${input.latitude.toFixed(5)}, ${input.longitude.toFixed(5)}`
    );
  }
  const locationText =
    locationParts.length > 0
      ? locationParts.join(' | ')
      : 'GPS coordinates unavailable';
  const mapPart = input.mapsUrl ? ` Map: ${input.mapsUrl}` : '';
  return `SAFEHER ${alertType.toUpperCase()}: ${safeName} needs urgent assistance (${input.triggeredAt}). Location: ${locationText}.${mapPart}`;
}

interface Msg91SendResult {
  accepted: boolean;
  requestId: string | null;
  errorMessage: string | null;
}

async function sendViaMsg91FlowApi(params: {
  authKey: string;
  senderId: string;
  templateId: string;
  route: string;
  mobileDigits: string;
  variables: {
    user_name: string;
    alert_type: string;
    timestamp: string;
    location: string;
    maps_url: string;
    message_text: string;
  };
}): Promise<Msg91SendResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch('https://control.msg91.com/api/v5/flow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        authkey: params.authKey,
      },
      body: JSON.stringify({
        template_id: params.templateId,
        sender: params.senderId,
        short_url: '0',
        route: params.route,
        recipients: [
          {
            mobiles: params.mobileDigits,
            name: params.variables.user_name,
            alert_type: params.variables.alert_type,
            timestamp: params.variables.timestamp,
            location: params.variables.location,
            maps_link: params.variables.maps_url,
            var1: params.variables.user_name,
            var2: params.variables.timestamp,
            var3: params.variables.location,
            var4: params.variables.maps_url,
          },
        ],
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      type?: string;
      message?: string;
      request_id?: string;
    };

    if (!response.ok || data.type === 'error') {
      return {
        accepted: false,
        requestId: null,
        errorMessage:
          data.message?.trim() ||
          `MSG91 rejected the request with HTTP ${response.status}.`,
      };
    }

    const requestId =
      typeof data.request_id === 'string' && data.request_id.trim()
        ? data.request_id.trim()
        : typeof data.message === 'string' && data.message.trim()
          ? data.message.trim()
          : null;

    return {
      accepted: true,
      requestId,
      errorMessage: null,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      accepted: false,
      requestId: null,
      errorMessage: isAbort
        ? 'Network timeout contacting MSG91 SMS gateway.'
        : err instanceof Error
          ? `Network failure contacting MSG91: ${err.message}`
          : 'Network error contacting MSG91 SMS gateway.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function triggerEmergencySmsDispatch(
  input: TriggerEmergencySmsInput
): Promise<SmsDispatchRecord> {
  // 1. Idempotency check: prevent duplicate dispatches for the same SOS expiry event
  const existingId = idempotencyIndex.get(input.idempotencyKey);
  if (existingId) {
    const existingRecord = dispatchStore.get(existingId);
    if (existingRecord) {
      return { ...existingRecord, duplicate: true };
    }
  }

  const inFlight = inFlightKeys.get(input.idempotencyKey);
  if (inFlight) {
    const record = await inFlight;
    return { ...record, duplicate: true };
  }

  const execution = (async (): Promise<SmsDispatchRecord> => {
    const nowIso = new Date().toISOString();
    const dispatchId = `sms-${crypto.randomUUID()}`;
    const config = getSmsConfigSummary();

    const safeMapsUrl =
      validateMapsUrl(input.location.mapsUrl) ||
      (input.location.latitude !== null && input.location.longitude !== null
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${input.location.latitude.toFixed(6)},${input.location.longitude.toFixed(6)}`
          )}`
        : null);

    const smsPreview = buildEmergencySmsPreview({
      userName: input.userName,
      silentMode: input.silentMode,
      triggeredAt: input.triggeredAt,
      address: input.location.address,
      latitude: input.location.latitude,
      longitude: input.location.longitude,
      mapsUrl: safeMapsUrl,
    });

    const locationSummary =
      [
        input.location.address,
        input.location.latitude !== null && input.location.longitude !== null
          ? `${input.location.latitude.toFixed(5)}, ${input.location.longitude.toFixed(5)}`
          : null,
      ]
        .filter(Boolean)
        .join(' | ') || 'GPS unavailable';

    // Initialize every recipient honestly as Pending
    const initialRecords: SmsRecipientStatusRecord[] = input.recipients.map((r) => ({
      guardianId: r.guardianId,
      guardianName: r.name,
      relationship: r.relationship,
      tier: r.tier,
      phoneMasked: maskPhoneNumber(r.phone),
      consentGranted: Boolean(r.smsConsent),
      status: 'Pending',
      targetMode: config.testMode ? 'test_number' : config.mode === 'live' ? 'live' : 'blocked',
      providerRequestId: null,
      reason: 'Queued for server-side validation.',
      updatedAt: nowIso,
    }));

    const dispatchRecord: SmsDispatchRecord = {
      dispatchId,
      idempotencyKey: input.idempotencyKey,
      sosSessionId: input.sosSessionId,
      provider: 'msg91',
      mode: config.mode,
      createdAt: nowIso,
      updatedAt: nowIso,
      smsPreview,
      mapsUrl: safeMapsUrl,
      recipients: initialRecords,
    };

    dispatchStore.set(dispatchId, dispatchRecord);
    idempotencyIndex.set(input.idempotencyKey, dispatchId);
    pruneOldRecords();

    const authKey = process.env.MSG91_AUTH_KEY?.trim() || '';
    const senderId = process.env.MSG91_SENDER_ID?.trim() || '';
    const templateId = process.env.MSG91_TEMPLATE_ID?.trim() || '';
    const route = process.env.MSG91_ROUTE?.trim() || '4';
    const verifiedTestNumber = process.env.SMS_VERIFIED_TEST_NUMBER?.trim() || '';

    // Process each recipient independently so one failure does not block others
    const updatedRecipients = await Promise.all(
      input.recipients.map(async (recipient, idx): Promise<SmsRecipientStatusRecord> => {
        const base = initialRecords[idx];
        const stamp = new Date().toISOString();

        // Gate 1: Explicit guardian consent check
        if (!recipient.smsConsent) {
          return {
            ...base,
            status: 'Failed',
            targetMode: 'blocked',
            reason: 'SMS not sent: Guardian has not granted SMS notification consent.',
            updatedAt: stamp,
          };
        }

        // Gate 2: Provider credentials check
        if (!authKey || !senderId || !templateId) {
          return {
            ...base,
            status: 'Failed',
            targetMode: 'blocked',
            reason:
              'SMS not sent: Server SMS provider credentials (MSG91_AUTH_KEY, MSG91_SENDER_ID, MSG91_TEMPLATE_ID) are not configured.',
            updatedAt: stamp,
          };
        }

        // Gate 3: Test Mode vs Live Mode gating
        let targetDigits = '';
        let targetMode: 'test_number' | 'live' | 'blocked' = 'blocked';

        if (config.testMode) {
          if (!isValidCallablePhone(verifiedTestNumber)) {
            return {
              ...base,
              status: 'Failed',
              targetMode: 'blocked',
              reason:
                'SMS not sent: SMS_TEST_MODE is enabled, but SMS_VERIFIED_TEST_NUMBER is missing or invalid.',
              updatedAt: stamp,
            };
          }
          targetDigits = normalizePhoneDigits(verifiedTestNumber);
          targetMode = 'test_number';
        } else {
          if (!config.liveSendEnabled) {
            return {
              ...base,
              status: 'Failed',
              targetMode: 'blocked',
              reason:
                'SMS not sent: Live emergency SMS sending requires SMS_ALLOW_LIVE_SEND=true on the server.',
              updatedAt: stamp,
            };
          }
          if (recipient.isDemo || recipient.phone.toLowerCase().includes('demo')) {
            return {
              ...base,
              status: 'Failed',
              targetMode: 'blocked',
              reason:
                'SMS not sent: Contact uses a demo placeholder number. Replace with a verified mobile number for live dispatch.',
              updatedAt: stamp,
            };
          }
          if (!isValidCallablePhone(recipient.phone)) {
            return {
              ...base,
              status: 'Failed',
              targetMode: 'blocked',
              reason: 'SMS not sent: Guardian phone number is invalid for carrier routing.',
              updatedAt: stamp,
            };
          }
          targetDigits = normalizePhoneDigits(recipient.phone);
          targetMode = 'live';
        }

        // Gate 4: Dispatch request to MSG91 Flow API
        const msg91Res = await sendViaMsg91FlowApi({
          authKey,
          senderId,
          templateId,
          route,
          mobileDigits: targetDigits,
          variables: {
            user_name: input.userName.slice(0, 60),
            alert_type: input.silentMode ? 'Silent SOS' : 'Emergency SOS',
            timestamp: input.triggeredAt,
            location: locationSummary.slice(0, 140),
            maps_url: safeMapsUrl || 'Location unavailable',
            message_text: smsPreview,
          },
        });

        const doneStamp = new Date().toISOString();

        if (!msg91Res.accepted) {
          return {
            ...base,
            status: 'Failed',
            targetMode,
            providerRequestId: null,
            reason: msg91Res.errorMessage || 'SMS provider rejected the request.',
            updatedAt: doneStamp,
          };
        }

        // IMPORTANT: Provider accepting the request means "Submitted" — NEVER "Delivered"
        // until a real carrier delivery report (DLR) confirms delivery.
        if (msg91Res.requestId) {
          providerRequestLookup.set(msg91Res.requestId, {
            dispatchId,
            guardianId: recipient.guardianId,
          });
        }

        return {
          ...base,
          status: 'Submitted',
          targetMode,
          providerRequestId: msg91Res.requestId,
          reason:
            targetMode === 'test_number'
              ? `Submitted to MSG91 for verified test number (${maskPhoneNumber(verifiedTestNumber)}). Awaiting carrier DLR confirmation.`
              : 'Submitted to MSG91 gateway. Awaiting carrier delivery report (DLR) confirmation.',
          updatedAt: doneStamp,
        };
      })
    );

    const finalized: SmsDispatchRecord = {
      ...dispatchRecord,
      updatedAt: new Date().toISOString(),
      recipients: updatedRecipients,
    };
    dispatchStore.set(dispatchId, finalized);
    return finalized;
  })();

  inFlightKeys.set(input.idempotencyKey, execution);
  try {
    return await execution;
  } finally {
    inFlightKeys.delete(input.idempotencyKey);
  }
}

export function getSmsDispatchStatus(dispatchId: string): SmsDispatchRecord | null {
  return dispatchStore.get(dispatchId) ?? null;
}

export function verifyWebhookSecret(providedSecret: string | undefined): boolean {
  const configuredSecret = process.env.MSG91_WEBHOOK_SECRET?.trim();
  if (!configuredSecret || !providedSecret) return false;
  const a = Buffer.from(configuredSecret, 'utf8');
  const b = Buffer.from(providedSecret.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function applyMsg91DeliveryReport(params: {
  requestId: string;
  deliveryStatus: 'Delivered' | 'Failed';
  detail?: string;
}): SmsDispatchRecord | null {
  const ref = providerRequestLookup.get(params.requestId);
  if (!ref) return null;
  const record = dispatchStore.get(ref.dispatchId);
  if (!record) return null;

  const nowIso = new Date().toISOString();
  const nextRecipients = record.recipients.map((r) => {
    if (r.guardianId !== ref.guardianId) return r;
    return {
      ...r,
      status: params.deliveryStatus,
      reason:
        params.detail?.trim() ||
        (params.deliveryStatus === 'Delivered'
          ? 'Confirmed delivered by carrier DLR webhook.'
          : 'Carrier DLR reported delivery failure.'),
      updatedAt: nowIso,
    };
  });

  const updated: SmsDispatchRecord = {
    ...record,
    updatedAt: nowIso,
    recipients: nextRecipients,
  };
  dispatchStore.set(record.dispatchId, updated);
  return updated;
}
