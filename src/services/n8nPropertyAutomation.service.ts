import { v4 as uuidv4 } from 'uuid';
import config from '../config/environment.config';
import Apartment from '../models/apartment.model';
import SocialPublication, { PublicationMode, PublicationStatus } from '../models/social-publication.model';

export interface N8nPropertyWebhookPayload {
  eventId: string;
  eventType: 'property.published';
  schemaVersion: 1;
  occurredAt: string;
  dryRun: boolean;
  property: {
    id: string;
    title: string;
    description: string;
    propertyType: string;
    listingPurpose: string;
    status: string;
    location: {
      countryCode?: string;
      region?: string;
      prefecture?: string;
      city?: string;
      postalCode?: string;
      publicLocation?: string;
    };
    pricing: {
      currency?: string;
      amount?: number;
      billingPeriod?: string;
      deposit?: number;
      keyMoney?: number;
      maintenanceFee?: number;
      rentItems: Array<{ information: string; price: number }>;
      initialCostItems: Array<{ information: string; price: number }>;
    };
    specifications: {
      layout?: string;
      bedrooms?: number;
      bathrooms?: number;
      area?: number;
      areaUnit?: string;
      maxGuests?: number;
    };
    transportation: {
      nearestStation?: string;
      nearbyStations: Array<{
        name: string;
        line?: string;
        distanceKm: number;
        walkingMinutes: number;
      }>;
      roadAccess?: string;
    };
    amenities: {
      list: string[];
      furnished?: boolean;
      petFriendly?: boolean;
    };
    availability: {
      availableFrom?: string;
      availableTo?: string;
      visaFriendly?: boolean;
      noGuarantor?: boolean;
      acceptedVisaTypes: string[];
    };
    images: string[];
    primaryImageUrl: string;
    publicPropertyUrl: string;
    publicContact: {
      agencyName?: string;
    };
  };
}

export interface AutomationConfigInput {
  enabled: boolean;
  dryRun: boolean;
  webhookUrl?: string;
  webhookSecret?: string;
  timeoutMs: number;
  publicFrontendUrl: string;
}

export interface DispatchResult {
  status: PublicationStatus;
  eventId?: string;
  facebookPostId?: string;
  facebookPhotoIds?: string[];
  reason?: string;
}

const PRIVATE_OR_LOCAL_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|::1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)$/i;

const isPublicHttpsUrl = (raw?: string): boolean => {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (PRIVATE_OR_LOCAL_HOST_RE.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
};

/**
 * Converts a stored property image URL into a public, Facebook-compatible JPEG/PNG HTTPS URL.
 * - Preserves original Cloudinary asset untouched (uses delivery URL transformation only).
 * - Converts Cloudinary WebP / f_auto delivery URLs to f_jpg,q_auto:good.
 * - Rejects private, localhost, relative, or unsupported image URLs safely.
 */
export const toFacebookCompatibleImageUrl = (rawUrl?: string): string | null => {
  if (!isPublicHttpsUrl(rawUrl)) return null;
  const trimmed = String(rawUrl).trim();

  try {
    const parsed = new URL(trimmed);

    // Cloudinary delivery URL handling
    if (parsed.hostname.endsWith('cloudinary.com') && parsed.pathname.includes('/image/upload/')) {
      const marker = '/image/upload/';
      const idx = parsed.pathname.indexOf(marker);
      const prefix = parsed.pathname.slice(0, idx + marker.length);
      let rest = parsed.pathname.slice(idx + marker.length);

      // Replace .webp / .avif extension with .jpg for Meta Graph API compatibility
      if (/\.(webp|avif)$/i.test(rest)) {
        rest = rest.replace(/\.(webp|avif)$/i, '.jpg');
      }

      // Inject f_jpg,q_auto:good if f_jpg / f_png is not already present
      const firstSegment = rest.split('/')[0] || '';
      const hasFormatTransform = /(^|,)f_(jpg|jpeg|png)(,|$)/i.test(firstSegment);
      if (!hasFormatTransform) {
        if (/^v\d+$/.test(firstSegment) || !firstSegment.includes('_')) {
          rest = `f_jpg,q_auto:good/${rest}`;
        } else {
          // Replace f_auto or f_webp if present in existing transform segment
          const updatedSegment = firstSegment.replace(/f_(auto|webp|avif)/gi, 'f_jpg');
          const finalSegment = /(^|,)f_(jpg|jpeg|png)(,|$)/i.test(updatedSegment)
            ? updatedSegment
            : `${updatedSegment},f_jpg`;
          rest = [finalSegment, ...rest.split('/').slice(1)].join('/');
        }
      }

      parsed.pathname = `${prefix}${rest}`;
      return parsed.toString();
    }

    // Non-Cloudinary public HTTPS URLs: allow JPEG/PNG only
    if (/\.(jpe?g|png)(\?.*)?$/i.test(parsed.pathname + parsed.search)) {
      return parsed.toString();
    }

    return null;
  } catch {
    return null;
  }
};

export const buildPublicPropertyUrl = (propertyId: string, baseUrl?: string): string | null => {
  const cleanId = String(propertyId || '').trim();
  if (!cleanId || !/^[a-fA-F0-9]{24}$/.test(cleanId)) return null;

  const base = String(baseUrl || config.PUBLIC_FRONTEND_URL || '').trim().replace(/\/+$/, '');
  if (!isPublicHttpsUrl(base)) return null;

  const fullUrl = `${base}/property/${cleanId}`;
  return isPublicHttpsUrl(fullUrl) ? fullUrl : null;
};

const parseAcceptedVisaTypes = (raw: any): string[] => {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((x) => String(x || '').trim()).filter(Boolean);
        }
      } catch {
        // fall through to comma split
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

const cleanString = (v: any): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const cleanNumber = (v: any): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const num = Number(v);
  return Number.isFinite(num) ? num : undefined;
};

const cleanIsoDate = (v: any): string | undefined => {
  if (!v) return undefined;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

export const buildN8nPropertyPayload = (
  apartment: any,
  options: { eventId: string; dryRun: boolean; publicFrontendUrl?: string }
): N8nPropertyWebhookPayload | null => {
  if (!apartment) return null;

  const propertyId = String(apartment._id || apartment.id || '').trim();
  const publicPropertyUrl = buildPublicPropertyUrl(propertyId, options.publicFrontendUrl);
  if (!publicPropertyUrl) return null;

  const title = cleanString(apartment.title);
  if (!title) return null;

  const rawImages: string[] = Array.isArray(apartment.images) ? apartment.images : [];
  const validImages = Array.from(
    new Set(
      rawImages
        .map((url) => toFacebookCompatibleImageUrl(url))
        .filter((url): url is string => Boolean(url))
    )
  );
  if (validImages.length === 0) return null;

  const listingPurpose = cleanString(apartment.listingPurpose) || 'rent';

  const rentItems = Array.isArray(apartment.rentItems)
    ? apartment.rentItems
        .filter((i: any) => i && cleanString(i.information) && cleanNumber(i.price) !== undefined)
        .map((i: any) => ({
          information: String(i.information).trim(),
          price: Number(i.price),
        }))
    : [];

  const initialCostItems = Array.isArray(apartment.initialCostItems)
    ? apartment.initialCostItems
        .filter((i: any) => i && cleanString(i.information) && cleanNumber(i.price) !== undefined)
        .map((i: any) => ({
          information: String(i.information).trim(),
          price: Number(i.price),
        }))
    : [];

  const nearbyStations = Array.isArray(apartment.nearbyStations)
    ? apartment.nearbyStations
        .filter((s: any) => s && cleanString(s.name))
        .map((s: any) => ({
          name: String(s.name).trim(),
          ...(cleanString(s.line) ? { line: String(s.line).trim() } : {}),
          distanceKm: cleanNumber(s.distanceKm) ?? 0,
          walkingMinutes: cleanNumber(s.walkingMinutes) ?? 0,
        }))
    : [];

  const amenitiesList = Array.isArray(apartment.amenities)
    ? apartment.amenities.map((a: any) => String(a || '').trim()).filter(Boolean)
    : [];

  const agencyName =
    cleanString(apartment.propertyOwnerCompany) ||
    cleanString(apartment.company?.name) ||
    cleanString(apartment.agentName);

  const payload: N8nPropertyWebhookPayload = {
    eventId: options.eventId,
    eventType: 'property.published',
    schemaVersion: 1,
    occurredAt: new Date().toISOString(),
    dryRun: Boolean(options.dryRun),
    property: {
      id: propertyId,
      title,
      description: cleanString(apartment.description) || '',
      propertyType: cleanString(apartment.type) || '',
      listingPurpose,
      status: String(apartment.status || '').trim(),
      location: {
        ...(cleanString(apartment.countryCode) ? { countryCode: cleanString(apartment.countryCode) } : {}),
        ...(cleanString(apartment.region) ? { region: cleanString(apartment.region) } : {}),
        ...(cleanString(apartment.prefecture) ? { prefecture: cleanString(apartment.prefecture) } : {}),
        ...(cleanString(apartment.city) ? { city: cleanString(apartment.city) } : {}),
        ...(cleanString(apartment.postalCode) ? { postalCode: cleanString(apartment.postalCode) } : {}),
        ...(cleanString(apartment.location) ? { publicLocation: cleanString(apartment.location) } : {}),
      },
      pricing: {
        ...(cleanString(apartment.currency) ? { currency: cleanString(apartment.currency) } : {}),
        ...(cleanNumber(apartment.rent) !== undefined ? { amount: cleanNumber(apartment.rent) } : {}),
        ...(cleanString(apartment.billingPeriod) ? { billingPeriod: cleanString(apartment.billingPeriod) } : {}),
        ...(cleanNumber(apartment.deposit) !== undefined ? { deposit: cleanNumber(apartment.deposit) } : {}),
        ...(cleanNumber(apartment.keyMoney) !== undefined ? { keyMoney: cleanNumber(apartment.keyMoney) } : {}),
        ...(cleanNumber(apartment.maintenanceFee) !== undefined ? { maintenanceFee: cleanNumber(apartment.maintenanceFee) } : {}),
        rentItems,
        initialCostItems,
      },
      specifications: {
        ...(cleanString(apartment.layout) ? { layout: cleanString(apartment.layout) } : {}),
        ...(cleanNumber(apartment.bedrooms) !== undefined ? { bedrooms: cleanNumber(apartment.bedrooms) } : {}),
        ...(cleanNumber(apartment.bathrooms) !== undefined ? { bathrooms: cleanNumber(apartment.bathrooms) } : {}),
        ...(cleanNumber(apartment.area) !== undefined ? { area: cleanNumber(apartment.area) } : {}),
        ...(cleanString(apartment.areaUnit) ? { areaUnit: cleanString(apartment.areaUnit) } : {}),
        ...(cleanNumber(apartment.maxGuests) !== undefined ? { maxGuests: cleanNumber(apartment.maxGuests) } : {}),
      },
      transportation: {
        ...(cleanString(apartment.nearestStation) ? { nearestStation: cleanString(apartment.nearestStation) } : {}),
        nearbyStations,
        ...(cleanString(apartment.roadAccess) ? { roadAccess: cleanString(apartment.roadAccess) } : {}),
      },
      amenities: {
        list: amenitiesList,
        ...(typeof apartment.furnished === 'boolean' ? { furnished: apartment.furnished } : {}),
        ...(typeof apartment.petFriendly === 'boolean' ? { petFriendly: apartment.petFriendly } : {}),
      },
      availability: {
        ...(cleanIsoDate(apartment.availableFrom) ? { availableFrom: cleanIsoDate(apartment.availableFrom) } : {}),
        ...(cleanIsoDate(apartment.availableTo) ? { availableTo: cleanIsoDate(apartment.availableTo) } : {}),
        ...(typeof apartment.visaFriendly === 'boolean' ? { visaFriendly: apartment.visaFriendly } : {}),
        ...(typeof apartment.noGuarantor === 'boolean' ? { noGuarantor: apartment.noGuarantor } : {}),
        acceptedVisaTypes: parseAcceptedVisaTypes(apartment.visaType),
      },
      images: validImages,
      primaryImageUrl: validImages[0],
      publicPropertyUrl,
      publicContact: {
        ...(agencyName ? { agencyName } : {}),
      },
    },
  };

  return payload;
};

export const parseN8nWebhookResponse = (
  httpStatus: number,
  body: any,
  dryRun: boolean
): {
  publicationStatus: PublicationStatus;
  facebookPostId?: string;
  facebookPhotoIds?: string[];
  error?: string;
} => {
  // HTTP 5xx is ambiguous in live mode (n8n may have already published to Facebook before returning 5xx)
  if (httpStatus >= 500) {
    return {
      publicationStatus: dryRun ? 'failed' : 'unknown',
      error: `Webhook returned ambiguous HTTP ${httpStatus} (requires reconciliation before retry)`,
    };
  }

  if (httpStatus < 200 || httpStatus >= 300) {
    return {
      publicationStatus: 'failed',
      error: `Webhook returned HTTP ${httpStatus}`,
    };
  }

  const data = Array.isArray(body) ? body[0] : body;
  if (!data || typeof data !== 'object') {
    return {
      publicationStatus: 'failed',
      error: 'Empty or non-JSON webhook response',
    };
  }

  const reportedStatus = String(data.publicationStatus || '').toLowerCase().trim();

  if (reportedStatus === 'skipped') {
    return {
      publicationStatus: 'skipped',
      error: cleanString(data.reason) || undefined,
    };
  }

  if (dryRun || reportedStatus === 'preview') {
    return {
      publicationStatus: 'preview',
    };
  }

  // Live publishing: require a confirmed Facebook post identifier (never trust HTTP 200 alone)
  const facebookPostId =
    cleanString(data.facebookPostId) ||
    cleanString(data.post_id) ||
    (cleanString(data.id) && String(data.id).includes('_') ? cleanString(data.id) : undefined);

  const facebookPhotoIds: string[] = [];
  if (Array.isArray(data.facebookPhotoIds)) {
    data.facebookPhotoIds.forEach((p: any) => {
      const s = cleanString(String(p || ''));
      if (s) facebookPhotoIds.push(s);
    });
  } else if (cleanString(data.photo_id)) {
    facebookPhotoIds.push(String(data.photo_id).trim());
  } else if (cleanString(data.id) && cleanString(data.post_id) && data.id !== data.post_id) {
    facebookPhotoIds.push(String(data.id).trim());
  }

  if (!facebookPostId) {
    return {
      publicationStatus: 'failed',
      facebookPhotoIds,
      error: 'Live webhook response did not include a confirmed Facebook post ID',
    };
  }

  return {
    publicationStatus: 'published',
    facebookPostId,
    facebookPhotoIds,
  };
};

const getRuntimeConfig = (override?: Partial<AutomationConfigInput>): AutomationConfigInput => ({
  enabled: override?.enabled ?? config.N8N_AUTOMATION_ENABLED,
  dryRun: override?.dryRun ?? config.N8N_DRY_RUN,
  webhookUrl: override?.webhookUrl ?? config.N8N_PROPERTY_WEBHOOK_URL,
  webhookSecret: override?.webhookSecret ?? config.N8N_WEBHOOK_SECRET,
  timeoutMs: override?.timeoutMs ?? config.N8N_REQUEST_TIMEOUT_MS,
  publicFrontendUrl: override?.publicFrontendUrl ?? config.PUBLIC_FRONTEND_URL,
});

/**
 * Persists a durable 'pending' outbox record in MongoDB BEFORE background dispatch,
 * ensuring the job is never silently lost if Railway restarts mid-request.
 */
export const enqueuePropertyPublishedJob = async (
  apartment: any,
  deps?: {
    configOverride?: Partial<AutomationConfigInput>;
    publicationModel?: typeof SocialPublication;
  }
): Promise<{ enqueued: boolean; eventId?: string; reason?: string }> => {
  const cfg = getRuntimeConfig(deps?.configOverride);
  const PubModel = deps?.publicationModel || SocialPublication;

  if (!cfg.enabled) {
    return { enqueued: false, reason: 'N8N_AUTOMATION_ENABLED is false' };
  }
  if (!apartment || apartment.deletedAt || String(apartment.status || '').toLowerCase() !== 'active') {
    return { enqueued: false, reason: 'Property is not active or is deleted' };
  }

  const propertyId = String(apartment._id || apartment.id || '').trim();
  const eventId = `evt_${propertyId}_${uuidv4().slice(0, 8)}`;
  const mode: PublicationMode = cfg.dryRun ? 'preview' : 'live';

  const payload = buildN8nPropertyPayload(apartment, {
    eventId,
    dryRun: cfg.dryRun,
    publicFrontendUrl: cfg.publicFrontendUrl,
  });
  if (!payload) {
    return { enqueued: false, reason: 'Property missing required public fields, URL, or valid images' };
  }

  try {
    await PubModel.create({
      propertyId,
      platform: 'facebook',
      mode,
      eventId,
      publicationStatus: 'pending',
      facebookPhotoIds: [],
      retryCount: 0,
    });
    return { enqueued: true, eventId };
  } catch (err: any) {
    if (err?.code === 11000) {
      return { enqueued: false, reason: `Publication record already exists for mode=${mode}` };
    }
    console.error('❌ [n8nAutomation] Failed to persist pending job:', err?.message || err);
    return { enqueued: false, reason: 'Failed to persist pending job' };
  }
};

export const dispatchPropertyPublishedAutomation = async (
  apartment: any,
  deps?: {
    fetchImpl?: typeof fetch;
    configOverride?: Partial<AutomationConfigInput>;
    publicationModel?: typeof SocialPublication;
  }
): Promise<DispatchResult> => {
  const cfg = getRuntimeConfig(deps?.configOverride);
  const PubModel = deps?.publicationModel || SocialPublication;
  const fetchFn = deps?.fetchImpl || globalThis.fetch;

  if (!cfg.enabled) {
    return { status: 'skipped', reason: 'N8N_AUTOMATION_ENABLED is false' };
  }

  if (!apartment || apartment.deletedAt || String(apartment.status || '').toLowerCase() !== 'active') {
    return { status: 'skipped', reason: 'Property is not active or is deleted' };
  }

  if (!isPublicHttpsUrl(cfg.webhookUrl)) {
    return { status: 'skipped', reason: 'N8N_PROPERTY_WEBHOOK_URL is not a valid HTTPS URL' };
  }

  if (!cfg.webhookSecret) {
    return { status: 'skipped', reason: 'N8N_WEBHOOK_SECRET is not configured' };
  }

  const propertyId = String(apartment._id || apartment.id || '').trim();
  const eventId = `evt_${propertyId}_${uuidv4().slice(0, 8)}`;
  const payload = buildN8nPropertyPayload(apartment, {
    eventId,
    dryRun: cfg.dryRun,
    publicFrontendUrl: cfg.publicFrontendUrl,
  });

  if (!payload) {
    return { status: 'skipped', reason: 'Property missing required public fields, URL, or valid images' };
  }

  const mode: PublicationMode = cfg.dryRun ? 'preview' : 'live';

  // Atomically claim publication job (prevents concurrent or duplicate live posts)
  let record: any = null;
  try {
    record = await PubModel.findOneAndUpdate(
      {
        propertyId,
        platform: 'facebook',
        mode,
        publicationStatus: { $in: ['pending', 'failed', ...(mode === 'preview' ? ['preview', 'skipped'] : [])] },
      },
      {
        $set: {
          eventId,
          publicationStatus: 'processing',
          lastError: undefined,
        },
        $inc: { retryCount: 1 },
      },
      { new: true }
    );

    if (!record) {
      // Check if an immutable/in-flight record already exists
      const existing = await PubModel.findOne({ propertyId, platform: 'facebook', mode }).lean();
      if (existing) {
        return {
          status: 'skipped',
          eventId: (existing as any).eventId,
          facebookPostId: (existing as any).facebookPostId,
          reason: `Already ${(existing as any).publicationStatus} for mode=${mode}`,
        };
      }

      // First-time atomic insert (protected by unique index on { propertyId, platform, mode })
      record = await PubModel.create({
        propertyId,
        platform: 'facebook',
        mode,
        eventId,
        publicationStatus: 'processing',
        facebookPhotoIds: [],
        retryCount: 0,
      });
    }
  } catch (claimErr: any) {
    if (claimErr?.code === 11000) {
      return { status: 'skipped', reason: 'Concurrent publication already claimed' };
    }
    console.error('❌ [n8nAutomation] Failed to claim publication record:', claimErr?.message || claimErr);
    return { status: 'failed', reason: 'Failed to claim publication record' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const response = await fetchFn(cfg.webhookUrl!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': cfg.webhookSecret,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let responseBody: any = null;
    try {
      responseBody = await response.json();
    } catch {
      responseBody = null;
    }

    const parsed = parseN8nWebhookResponse(response.status, responseBody, cfg.dryRun);

    await PubModel.findByIdAndUpdate(record._id, {
      $set: {
        publicationStatus: parsed.publicationStatus,
        ...(parsed.facebookPostId ? { facebookPostId: parsed.facebookPostId } : {}),
        ...(parsed.facebookPhotoIds ? { facebookPhotoIds: parsed.facebookPhotoIds } : {}),
        ...(parsed.publicationStatus === 'published' ? { publishedAt: new Date() } : {}),
        lastError: parsed.error || undefined,
      },
    });

    return {
      status: parsed.publicationStatus,
      eventId,
      facebookPostId: parsed.facebookPostId,
      facebookPhotoIds: parsed.facebookPhotoIds,
      reason: parsed.error,
    };
  } catch (err: any) {
    // Ambiguous network/timeout error: Facebook may already have published -> mark 'unknown'
    const isTimeoutOrNetwork = err?.name === 'AbortError' || err?.code === 'ECONNRESET' || err?.code === 'ETIMEDOUT';
    const nextStatus: PublicationStatus = isTimeoutOrNetwork ? 'unknown' : 'failed';
    const safeError = isTimeoutOrNetwork
      ? `Webhook request timed out or interrupted after ${cfg.timeoutMs}ms (requires reconciliation)`
      : `Webhook dispatch failed: ${err?.message || 'Network error'}`;

    await PubModel.findByIdAndUpdate(record._id, {
      $set: {
        publicationStatus: nextStatus,
        lastError: safeError,
      },
    }).catch(() => {});

    return { status: nextStatus, eventId, reason: safeError };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Railway restart recovery: resumes 'pending' jobs only (never blindly retries 'unknown' or 'published').
 */
export const recoverPendingPublications = async (deps?: {
  fetchImpl?: typeof fetch;
  configOverride?: Partial<AutomationConfigInput>;
  publicationModel?: typeof SocialPublication;
  apartmentModel?: typeof Apartment;
}): Promise<number> => {
  const cfg = getRuntimeConfig(deps?.configOverride);
  if (!cfg.enabled) return 0;

  const PubModel = deps?.publicationModel || SocialPublication;
  const AptModel = deps?.apartmentModel || Apartment;

  const pendingJobs = await PubModel.find({
    platform: 'facebook',
    publicationStatus: 'pending',
  })
    .limit(20)
    .lean();

  let processed = 0;
  for (const job of pendingJobs as any[]) {
    const apt = await AptModel.findById(job.propertyId).lean();
    if (!apt || (apt as any).deletedAt || (apt as any).status !== 'active') {
      await PubModel.findByIdAndUpdate(job._id, {
        $set: { publicationStatus: 'skipped', lastError: 'Property no longer active during recovery' },
      });
      continue;
    }
    await dispatchPropertyPublishedAutomation(apt, {
      fetchImpl: deps?.fetchImpl,
      configOverride: { ...cfg, dryRun: job.mode === 'preview' },
      publicationModel: PubModel,
    });
    processed += 1;
  }

  return processed;
};
