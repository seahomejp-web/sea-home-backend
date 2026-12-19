/// <reference types="jest" />
import { createApartment, updateApartment } from '../src/controllers/apartment.controller';
import Apartment from '../src/models/apartment.model';
import User from '../src/models/user.model';
import * as cloudinaryUtil from '../src/utils/cloudinary';
import * as socketUtil from '../src/utils/socket';
import * as activityUtil from '../src/utils/activityLogger';
import * as n8nService from '../src/services/n8nPropertyAutomation.service';

const SAMPLE_APT_ID = '67f1a2b3c4d5e6f7a8b9c0d1';
const SAMPLE_COMPANY_ID = '67f1a2b3c4d5e6f7a8b9c000';

const createMockRes = () => {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
  };
  return res;
};

describe('Apartment Controller -> n8n Automation Integration', () => {
  let enqueueSpy: jest.SpyInstance;
  let dispatchSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(User, 'findById').mockReturnValue({
      select: jest.fn().mockResolvedValue({ role: 'company' }),
    } as any);
    jest.spyOn(cloudinaryUtil, 'uploadImageToCloudinary').mockResolvedValue(
      'https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/test.webp'
    );
    jest.spyOn(socketUtil, 'getSocketIO').mockReturnValue({ emit: jest.fn() } as any);
    jest.spyOn(activityUtil, 'logActivity').mockResolvedValue(undefined as any);
    enqueueSpy = jest
      .spyOn(n8nService, 'enqueuePropertyPublishedJob')
      .mockResolvedValue({ enqueued: true, eventId: 'evt_test' });
    dispatchSpy = jest
      .spyOn(n8nService, 'dispatchPropertyPublishedAutomation')
      .mockResolvedValue({ status: 'preview', eventId: 'evt_test' });
  });

  test('1. createApartment with active status persists DB, enqueues durable pending job, and triggers automation', async () => {
    jest.spyOn(Apartment, 'create').mockResolvedValue({
      _id: SAMPLE_APT_ID,
      title: 'Colombo Luxury Suite',
      status: 'active',
      deletedAt: null,
      location: 'Colombo, Sri Lanka',
      images: ['https://res.cloudinary.com/demo/image/upload/v1730000000/seahomenet/properties/test.webp'],
      company: SAMPLE_COMPANY_ID,
    } as any);

    const req: any = {
      user: { id: SAMPLE_COMPANY_ID, role: 'company', name: 'Partner' },
      files: [{ buffer: Buffer.from('img'), originalname: 'a.jpg', mimetype: 'image/jpeg' }],
      body: {
        title: 'Colombo Luxury Suite',
        type: 'Apartment',
        description: 'Modern suite',
        rent: '120000',
        layout: '2LDK',
        bedrooms: '2',
        area: '65',
        propertyAddress: 'Colombo 03',
        location: 'Colombo, Sri Lanka',
        countryCode: 'LK',
        currency: 'LKR',
        availableFrom: '2026-06-01',
        status: 'active',
      },
    };
    const res = createMockRes();

    await createApartment(req, res);

    expect(res.statusCode).toBe(201);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
  });

  test('2. createApartment with draft status does NOT enqueue or trigger automation', async () => {
    jest.spyOn(Apartment, 'create').mockResolvedValue({
      _id: SAMPLE_APT_ID,
      title: 'Draft Suite',
      status: 'draft',
      deletedAt: null,
      images: [],
      company: SAMPLE_COMPANY_ID,
    } as any);

    const req: any = {
      user: { id: SAMPLE_COMPANY_ID, role: 'company', name: 'Partner' },
      files: [],
      body: { title: 'Draft Suite', status: 'draft' },
    };
    const res = createMockRes();

    await createApartment(req, res);

    expect(res.statusCode).toBe(201);
    expect(enqueueSpy).not.toHaveBeenCalled();
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  test('3. updateApartment transitioning draft -> active enqueues and triggers automation once', async () => {
    const mockAptDoc: any = {
      _id: SAMPLE_APT_ID,
      title: 'Draft Becoming Active',
      description: 'Ready to publish',
      location: 'Colombo, Sri Lanka',
      status: 'draft',
      deletedAt: null,
      company: SAMPLE_COMPANY_ID,
      save: jest.fn().mockResolvedValue(true),
    };
    jest.spyOn(Apartment, 'findById').mockResolvedValue(mockAptDoc);

    const req: any = {
      params: { id: SAMPLE_APT_ID },
      user: { id: SAMPLE_COMPANY_ID, role: 'company', name: 'Partner' },
      files: [],
      body: { status: 'active' },
    };
    const res = createMockRes();

    await updateApartment(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockAptDoc.save).toHaveBeenCalledTimes(1);
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
  });

  test('4. updateApartment ordinary edit on already-active property does NOT re-trigger automation', async () => {
    const mockAptDoc: any = {
      _id: SAMPLE_APT_ID,
      title: 'Already Active',
      description: 'Updated rent',
      location: 'Colombo, Sri Lanka',
      status: 'active',
      deletedAt: null,
      company: SAMPLE_COMPANY_ID,
      save: jest.fn().mockResolvedValue(true),
    };
    jest.spyOn(Apartment, 'findById').mockResolvedValue(mockAptDoc);

    const req: any = {
      params: { id: SAMPLE_APT_ID },
      user: { id: SAMPLE_COMPANY_ID, role: 'company', name: 'Partner' },
      files: [],
      body: { rent: '130000', status: 'active' },
    };
    const res = createMockRes();

    await updateApartment(req, res);

    expect(res.statusCode).toBe(200);
    expect(enqueueSpy).not.toHaveBeenCalled();
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  test('5. createApartment still returns 201 even if automation dispatch rejects', async () => {
    dispatchSpy.mockRejectedValue(new Error('Simulated n8n failure'));
    jest.spyOn(Apartment, 'create').mockResolvedValue({
      _id: SAMPLE_APT_ID,
      title: 'Resilient Property',
      status: 'active',
      deletedAt: null,
      images: ['https://res.cloudinary.com/demo/image/upload/v1/seahomenet/properties/x.jpg'],
      company: SAMPLE_COMPANY_ID,
    } as any);

    const req: any = {
      user: { id: SAMPLE_COMPANY_ID, role: 'company', name: 'Partner' },
      files: [{ buffer: Buffer.from('img'), originalname: 'a.jpg', mimetype: 'image/jpeg' }],
      body: {
        title: 'Resilient Property',
        type: 'Apartment',
        description: 'Desc',
        rent: '100000',
        layout: '1K',
        bedrooms: '1',
        area: '30',
        propertyAddress: 'Addr',
        location: 'Loc',
        availableFrom: '2026-06-01',
        status: 'active',
      },
    };
    const res = createMockRes();

    await createApartment(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
  });
});
