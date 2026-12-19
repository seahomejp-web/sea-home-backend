/// <reference types="jest" />
import {
  toFacebookCompatibleImageUrl,
  buildPublicPropertyUrl,
  buildN8nPropertyPayload,
  parseN8nWebhookResponse,
  dispatchPropertyPublishedAutomation,
  recoverPendingPublications,
  AutomationConfigInput,
} from '../src/services/n8nPropertyAutomation.service';

const SAMPLE_ID = '67f1a2b3c4d5e6f7a8b9c0d1';

const makeSampleApartment = (overrides: Record<string, any> = {}) => ({
  _id: SAMPLE_ID,
  title: 'Modern 1LDK Residence in Shinjuku',
  type: 'Apartment',
  description: 'Sunlit corner unit with balcony and fiber internet.',
  listingPurpose: 'rent',
  status: 'active',
  countryCode: 'JP',
  region: 'Kanto',
  prefecture: 'Tokyo',
  city: 'Shinjuku',
  postalCode: '160-0022',
  location: 'Shinjuku, Tokyo',
  currency: 'JPY',
  rent: 125000,
  billingPeriod: 'monthly',
  deposit: 125000,
  keyMoney: 0,
  maintenanceFee: 8000,
  rentItems: [{ information: 'Water', price: 2500 }],
  initialCostItems: [{ information: 'Cleaning', price: 35000 }],
  layout: '1LDK',
  bedrooms: 1,
  bathrooms: 1,
  area: 42,
  areaUnit: 'sqm',
  maxGuests: 2,
  nearestStation: 'Shinjuku Station',
  nearbyStations: [{ name: 'Shinjuku', line: 'JR Yamanote', distanceKm: 0.5, walkingMinutes: 6 }],
  roadAccess: 'Main Street',
  amenities: ['WiFi', 'Air Conditioning', 'Balcony'],
  furnished: true,
  petFriendly: false,
  availableFrom: new Date('2026-05-01T00:00:00.000Z'),
  visaFriendly: true,
  noGuarantor: false,
  visaType: 'Student Visa, Working Visa',
  images: [
    'https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/unit1.webp',
    'https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/unit2.jpg',
    'https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/unit1.webp',
  ],
  propertyOwnerCompany: 'SeaHome Partner Realty',
  deletedAt: null,
  ...overrides,
});

const baseConfig: AutomationConfigInput = {
  enabled: true,
  dryRun: false,
  webhookUrl: 'https://seahomenet.app.n8n.cloud/webhook/seahomenet-property-published',
  webhookSecret: 'test-webhook-secret-value',
  timeoutMs: 5000,
  publicFrontendUrl: 'https://www.seahomenet.com',
};

// In-memory mock of SocialPublication Mongoose model supporting atomic unique index behavior
const createMockPublicationModel = (initialDocs: any[] = []) => {
  const store: any[] = [...initialDocs];
  let seq = 1;

  const matches = (doc: any, query: any) =>
    Object.entries(query).every(([k, v]: [string, any]) => {
      if (v && typeof v === 'object' && Array.isArray(v.$in)) {
        return v.$in.includes(doc[k]);
      }
      return String(doc[k]) === String(v);
    });

  return {
    _store: store,
    findOneAndUpdate: jest.fn(async (query: any, update: any) => {
      const idx = store.findIndex((d) => matches(d, query));
      if (idx === -1) return null;
      const doc = store[idx];
      if (update.$set) Object.assign(doc, update.$set);
      if (update.$inc) {
        Object.entries(update.$inc).forEach(([k, v]: [string, any]) => {
          doc[k] = (doc[k] || 0) + v;
        });
      }
      return { ...doc };
    }),
    findOne: jest.fn((query: any) => ({
      lean: async () => store.find((d) => matches(d, query)) || null,
    })),
    create: jest.fn(async (data: any) => {
      const dup = store.find(
        (d) =>
          String(d.propertyId) === String(data.propertyId) &&
          d.platform === data.platform &&
          d.mode === data.mode
      );
      if (dup) {
        const err: any = new Error('E11000 duplicate key error');
        err.code = 11000;
        throw err;
      }
      const created = { _id: `pub_${seq++}`, ...data };
      store.push(created);
      return { ...created };
    }),
    findByIdAndUpdate: jest.fn(async (id: string, update: any) => {
      const doc = store.find((d) => d._id === id);
      if (doc && update.$set) Object.assign(doc, update.$set);
      return doc ? { ...doc } : null;
    }),
    find: jest.fn((query: any) => ({
      limit: () => ({
        lean: async () => store.filter((d) => matches(d, query)),
      }),
    })),
  } as any;
};

describe('n8nPropertyAutomation.service', () => {
  test('1. Cloudinary WebP -> JPEG URL conversion & private/unsupported URL rejection', () => {
    expect(
      toFacebookCompatibleImageUrl(
        'https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/sample.webp'
      )
    ).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_jpg,q_auto:good/v1730000000/seahomenet/properties/sample.jpg'
    );

    expect(
      toFacebookCompatibleImageUrl(
        'https://res.cloudinary.com/demo/image/upload/w_1280,f_auto/v1/seahomenet/properties/a.webp'
      )
    ).toBe(
      'https://res.cloudinary.com/demo/image/upload/w_1280,f_jpg/v1/seahomenet/properties/a.jpg'
    );

    expect(toFacebookCompatibleImageUrl('http://localhost:5001/uploads/test.jpg')).toBeNull();
    expect(toFacebookCompatibleImageUrl('https://127.0.0.1/uploads/test.jpg')).toBeNull();
    expect(toFacebookCompatibleImageUrl('/uploads/local.jpg')).toBeNull();
    expect(toFacebookCompatibleImageUrl('https://example.com/vector.svg')).toBeNull();
  });

  test('2. Direct public property URL generation & localhost rejection', () => {
    expect(buildPublicPropertyUrl(SAMPLE_ID, 'https://www.seahomenet.com/')).toBe(
      `https://www.seahomenet.com/property/${SAMPLE_ID}`
    );
    expect(buildPublicPropertyUrl(SAMPLE_ID, 'http://localhost:3000')).toBeNull();
    expect(buildPublicPropertyUrl('invalid-id', 'https://www.seahomenet.com')).toBeNull();
  });

  test('3. Payload mapping preserves 0, false, international currencies, and omits missing values', () => {
    const apt = makeSampleApartment({
      countryCode: 'LK',
      region: 'Western Province',
      prefecture: 'Colombo',
      city: 'Colombo',
      postalCode: '00300',
      location: 'Colombo, Sri Lanka',
      currency: 'LKR',
      rent: 85000,
      deposit: undefined,
      keyMoney: 0,
      petFriendly: false,
      noGuarantor: false,
    });

    const payload = buildN8nPropertyPayload(apt, {
      eventId: 'evt_test_1',
      dryRun: true,
      publicFrontendUrl: 'https://www.seahomenet.com',
    });

    expect(payload).not.toBeNull();
    expect(payload!.dryRun).toBe(true);
    expect(payload!.property.pricing.currency).toBe('LKR');
    expect(payload!.property.pricing.amount).toBe(85000);
    expect(payload!.property.pricing.keyMoney).toBe(0);
    expect(payload!.property.pricing.deposit).toBeUndefined();
    expect(payload!.property.amenities.petFriendly).toBe(false);
    expect(payload!.property.availability.noGuarantor).toBe(false);
    expect(payload!.property.images).toHaveLength(2); // deduplicated
    expect(payload!.property.primaryImageUrl).toBe(payload!.property.images[0]);
    expect(payload!.property.publicPropertyUrl).toBe(`https://www.seahomenet.com/property/${SAMPLE_ID}`);
  });

  test('4. Disabled automation skips without calling webhook', async () => {
    const mockFetch = jest.fn();
    const mockModel = createMockPublicationModel();
    const res = await dispatchPropertyPublishedAutomation(makeSampleApartment(), {
      fetchImpl: mockFetch as any,
      configOverride: { ...baseConfig, enabled: false },
      publicationModel: mockModel,
    });
    expect(res.status).toBe('skipped');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('5. Draft / deleted properties are never published', async () => {
    const mockFetch = jest.fn();
    const mockModel = createMockPublicationModel();
    const draftRes = await dispatchPropertyPublishedAutomation(
      makeSampleApartment({ status: 'draft' }),
      { fetchImpl: mockFetch as any, configOverride: baseConfig, publicationModel: mockModel }
    );
    const deletedRes = await dispatchPropertyPublishedAutomation(
      makeSampleApartment({ deletedAt: new Date() }),
      { fetchImpl: mockFetch as any, configOverride: baseConfig, publicationModel: mockModel }
    );
    expect(draftRes.status).toBe('skipped');
    expect(deletedRes.status).toBe('skipped');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('6. Live publication sends x-webhook-secret header and records facebookPostId & facebookPhotoIds', async () => {
    const mockFetch = jest.fn(async () => ({
      status: 200,
      json: async () => ({ id: '99887766', post_id: '1633047966549475_123456789' }),
    }));
    const mockModel = createMockPublicationModel();

    const res = await dispatchPropertyPublishedAutomation(makeSampleApartment(), {
      fetchImpl: mockFetch as any,
      configOverride: baseConfig,
      publicationModel: mockModel,
    });

    expect(res.status).toBe('published');
    expect(res.facebookPostId).toBe('1633047966549475_123456789');
    expect(res.facebookPhotoIds).toEqual(['99887766']);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0] as any;
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['x-webhook-secret']).toBe('test-webhook-secret-value');
  });

  test('7. Dry-run preview does NOT block a subsequent live publication', async () => {
    const mockFetch = jest.fn(async (_url: string, init: any) => {
      const sent = JSON.parse(init.body);
      if (sent.dryRun) {
        return { status: 200, json: async () => ({ publicationStatus: 'preview' }) };
      }
      return { status: 200, json: async () => ({ post_id: '1633047966549475_55555' }) };
    });
    const mockModel = createMockPublicationModel();
    const apt = makeSampleApartment();

    const previewRes = await dispatchPropertyPublishedAutomation(apt, {
      fetchImpl: mockFetch as any,
      configOverride: { ...baseConfig, dryRun: true },
      publicationModel: mockModel,
    });
    expect(previewRes.status).toBe('preview');

    const liveRes = await dispatchPropertyPublishedAutomation(apt, {
      fetchImpl: mockFetch as any,
      configOverride: { ...baseConfig, dryRun: false },
      publicationModel: mockModel,
    });
    expect(liveRes.status).toBe('published');
    expect(liveRes.facebookPostId).toBe('1633047966549475_55555');
  });

  test('8. Duplicate prevention & concurrent requests publish only once', async () => {
    const mockFetch = jest.fn(async () => ({
      status: 200,
      json: async () => ({ post_id: '1633047966549475_77777' }),
    }));
    const mockModel = createMockPublicationModel();
    const apt = makeSampleApartment();

    const [r1, r2] = await Promise.all([
      dispatchPropertyPublishedAutomation(apt, {
        fetchImpl: mockFetch as any,
        configOverride: baseConfig,
        publicationModel: mockModel,
      }),
      dispatchPropertyPublishedAutomation(apt, {
        fetchImpl: mockFetch as any,
        configOverride: baseConfig,
        publicationModel: mockModel,
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual(['published', 'skipped']);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  test('9. Ambiguous HTTP 500 in live mode marks unknown (prevents unsafe blind retry) without throwing', async () => {
    const mockFetch = jest.fn(async () => ({
      status: 500,
      json: async () => ({ message: 'Internal Error' }),
    }));
    const mockModel = createMockPublicationModel();

    const res = await dispatchPropertyPublishedAutomation(makeSampleApartment(), {
      fetchImpl: mockFetch as any,
      configOverride: baseConfig,
      publicationModel: mockModel,
    });

    expect(res.status).toBe('unknown');
    expect(mockModel._store[0].publicationStatus).toBe('unknown');
  });

  test('10. Webhook timeout marks status as unknown (not failed) to prevent blind duplicate retries', async () => {
    const mockFetch = jest.fn(async () => {
      const abortErr: any = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    });
    const mockModel = createMockPublicationModel();

    const res = await dispatchPropertyPublishedAutomation(makeSampleApartment(), {
      fetchImpl: mockFetch as any,
      configOverride: baseConfig,
      publicationModel: mockModel,
    });

    expect(res.status).toBe('unknown');
    expect(mockModel._store[0].publicationStatus).toBe('unknown');
  });

  test('11. HTTP 200 without confirmed Facebook post ID is NOT marked published', () => {
    const parsed = parseN8nWebhookResponse(200, { ok: true }, false);
    expect(parsed.publicationStatus).toBe('failed');
    expect(parsed.facebookPostId).toBeUndefined();
  });

  test('12. Railway restart recovery processes pending jobs and ignores unknown/published jobs', async () => {
    const mockFetch = jest.fn(async () => ({
      status: 200,
      json: async () => ({ post_id: '1633047966549475_99999' }),
    }));
    const mockPubModel = createMockPublicationModel([
      { _id: 'p1', propertyId: SAMPLE_ID, platform: 'facebook', mode: 'live', publicationStatus: 'pending', eventId: 'e1' },
      { _id: 'p2', propertyId: '67f1a2b3c4d5e6f7a8b9c0d2', platform: 'facebook', mode: 'live', publicationStatus: 'unknown', eventId: 'e2' },
    ]);
    const mockAptModel = {
      findById: jest.fn(() => ({
        lean: async () => makeSampleApartment(),
      })),
    } as any;

    const count = await recoverPendingPublications({
      fetchImpl: mockFetch as any,
      configOverride: baseConfig,
      publicationModel: mockPubModel,
      apartmentModel: mockAptModel,
    });

    expect(count).toBe(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPubModel._store[0].publicationStatus).toBe('published');
    expect(mockPubModel._store[1].publicationStatus).toBe('unknown');
  });
});
