jest.mock('../models/apartment.model', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  },
}));

jest.mock('../models/user.model', () => ({
  __esModule: true,
  default: { findById: jest.fn() },
}));

jest.mock('../utils/uploadToLocal', () => ({
  uploadToLocal: jest.fn(),
}));

jest.mock('../utils/socket', () => ({
  getSocketIO: jest.fn(() => ({ emit: jest.fn() })),
}));

import Apartment from '../models/apartment.model';
import User from '../models/user.model';
import apartmentRoutes from '../routes/apartment.routes';
import {
  createApartment,
  getApartmentById,
  getMyLentApartments,
  softDeleteApartment,
  updateApartment,
  uploadApartmentImages,
} from '../controllers/apartment.controller';
import { uploadToLocal } from '../utils/uploadToLocal';

const mockCreate = Apartment.create as jest.Mock;
const mockFind = Apartment.find as jest.Mock;
const mockFindById = Apartment.findById as jest.Mock;
const mockFindByIdAndUpdate = Apartment.findByIdAndUpdate as jest.Mock;
const mockFindUserById = User.findById as jest.Mock;
const mockUploadToLocal = uploadToLocal as jest.Mock;

const makeResponse = () => ({
  statusCode: 200,
  body: undefined as any,
  status(code: number) {
    this.statusCode = code;
    return this;
  },
  json(body: any) {
    this.body = body;
    return this;
  },
});

describe('regular-user apartment listings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registersMyLentBeforeApartmentId', () => {
    const layers = apartmentRoutes.stack as any[];
    const myLentIndex = layers.findIndex(
      layer => layer.route?.path === '/my-lent' && layer.route.methods.get
    );
    const apartmentIdIndex = layers.findIndex(
      layer => layer.route?.path === '/:id' && layer.route.methods.get
    );

    expect(myLentIndex).toBeGreaterThanOrEqual(0);
    expect(apartmentIdIndex).toBeGreaterThanOrEqual(0);
    expect(myLentIndex).toBeLessThan(apartmentIdIndex);
  });

  it('createsUserListingAsAppliedAndOwnedByRequester', async () => {
    mockFindUserById.mockReturnValue({
      select: jest.fn().mockResolvedValue({ role: 'user' }),
    });
    mockUploadToLocal.mockResolvedValue('/uploads/apartments/home.jpg');
    mockCreate.mockResolvedValue({ _id: 'apartment-1', status: 'applied' });
    const response = makeResponse();

    await createApartment(
      {
        user: { id: 'user-1', role: 'user' },
        body: {
          title: 'Sample home',
          type: 'apartment',
          description: 'Sunny apartment',
          layout: '2LDK',
          propertyAddress: '1 Test Street',
          location: 'Tokyo',
          rent: '120000',
          bedrooms: '2',
          area: '60',
          availableFrom: '2027-01-01',
          agentId: 'other-user',
          status: 'active',
        },
        files: [{
          buffer: Buffer.from('sample image'),
          originalname: 'home.jpg',
          mimetype: 'image/jpeg',
        }],
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ company: 'user-1', status: 'applied' })
    );
  });

  it('resetsOwnerEditsToApplied', async () => {
    const apartment = {
      company: 'user-1',
      status: 'active',
      title: 'Old title',
      location: 'Tokyo',
      description: 'Existing details',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(apartment);
    const response = makeResponse();

    await updateApartment(
      {
        params: { id: 'apartment-1' },
        user: { id: 'user-1', role: 'user' },
        body: {
          title: 'Updated title',
          company: 'other-user',
          status: 'active',
        },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(200);
    expect(apartment.company).toBe('user-1');
    expect(apartment.status).toBe('applied');
    expect(apartment.title).toBe('Updated title');
  });

  it('allowsOwnerToUploadImages', async () => {
    mockFindById.mockResolvedValue({ company: 'user-1', deletedAt: null });
    mockUploadToLocal.mockResolvedValue('/uploads/apartments/new.jpg');
    const response = makeResponse();

    await uploadApartmentImages(
      {
        params: { id: 'apartment-1' },
        user: { id: 'user-1', role: 'user' },
        files: [{
          buffer: Buffer.from('sample image'),
          originalname: 'new.jpg',
          mimetype: 'image/jpeg',
        }],
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual(['/uploads/apartments/new.jpg']);
  });

  it('doesNotAllowAnotherUserToUploadImages', async () => {
    mockFindById.mockResolvedValue({ company: 'owner-1', deletedAt: null });
    const response = makeResponse();

    await uploadApartmentImages(
      {
        params: { id: 'apartment-1' },
        user: { id: 'user-1', role: 'user' },
        files: [{
          buffer: Buffer.from('sample image'),
          originalname: 'new.jpg',
          mimetype: 'image/jpeg',
        }],
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(mockUploadToLocal).not.toHaveBeenCalled();
  });

  it('allowsOwnerToSoftDeleteListing', async () => {
    const apartment = { company: 'user-1', deletedAt: null };
    mockFindById.mockResolvedValue(apartment);
    mockFindByIdAndUpdate.mockResolvedValue(apartment);
    const response = makeResponse();

    await softDeleteApartment(
      {
        params: { id: 'apartment-1' },
        user: { id: 'user-1', role: 'user' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(200);
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      'apartment-1',
      expect.objectContaining({ deletedAt: expect.any(Date) })
    );
  });

  it('doesNotAllowAnotherUserToSoftDeleteListing', async () => {
    mockFindById.mockResolvedValue({ company: 'owner-1', deletedAt: null });
    const response = makeResponse();

    await softDeleteApartment(
      {
        params: { id: 'apartment-1' },
        user: { id: 'user-1', role: 'user' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(mockFindByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('returnsOnlyRequesterListings', async () => {
    const ownedListing = { _id: 'apartment-1', company: 'user-1', deletedAt: null };
    mockFind.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue([ownedListing]),
      }),
    });
    const response = makeResponse();

    await getMyLentApartments({ user: { id: 'user-1' } } as any, response as any);

    expect(mockFind).toHaveBeenCalledWith({ $or: [{ company: 'user-1' }] });
    expect(response.body.data).toEqual([ownedListing]);
  });

  it('filtersDeletedListingsFromOwnerList', async () => {
    const ownedListing = { _id: 'apartment-1', company: 'user-1', deletedAt: null };
    const deletedListing = { _id: 'apartment-2', company: 'user-1', deletedAt: new Date() };
    mockFind.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue([ownedListing, deletedListing]),
      }),
    });
    const response = makeResponse();

    await getMyLentApartments({ user: { id: 'user-1' } } as any, response as any);

    expect(response.body.data).toEqual([ownedListing]);
  });

  it('doesNotExposeSoftDeletedApartmentById', async () => {
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: 'apartment-1',
        deletedAt: new Date(),
      }),
    });
    const response = makeResponse();

    await getApartmentById({ params: { id: 'apartment-1' } } as any, response as any);

    expect(response.statusCode).toBe(404);
  });
});
