jest.mock('../models/visit-request.model', () => ({
  __esModule: true,
  default: { findById: jest.fn() },
}));

import VisitRequest from '../models/visit-request.model';
import visitRequestRoutes from '../routes/visit-requests.routes';
import { updateVisitRequest } from '../controllers/visit-request.controller';

const mockFindById = VisitRequest.findById as jest.Mock;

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

describe('visit request updates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers an update endpoint', () => {
    const updateRoute = (visitRequestRoutes.stack as any[]).find(
      (layer) => layer.route?.path === '/:id' && layer.route.methods.put
    );

    expect(updateRoute?.route?.methods.put).toBe(true);
  });

  it('updates only editable fields on the owner’s pending request', async () => {
    const visitRequest = {
      userId: { toString: () => 'user-1' },
      status: 'pending',
      preferredDate: new Date('2027-01-01'),
      preferredTime: '10:00',
      additionalNotes: '',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockResolvedValue(visitRequest);
    const response = makeResponse();

    await updateVisitRequest(
      {
        params: { id: 'visit-1' },
        body: {
          preferredDate: '2027-01-15',
          preferredTime: '12:30',
          additionalNotes: 'Please call on arrival.',
          status: 'cancelled',
          userId: 'other-user',
        },
        user: { id: 'user-1', role: 'user' },
      } as any,
      response as any,
      jest.fn()
    );

    expect(visitRequest.preferredDate).toEqual(new Date('2027-01-15'));
    expect(visitRequest.preferredTime).toBe('12:30');
    expect(visitRequest.additionalNotes).toBe('Please call on arrival.');
    expect(visitRequest.status).toBe('pending');
    expect(visitRequest.userId.toString()).toBe('user-1');
    expect(visitRequest.save).toHaveBeenCalled();
    expect(response.statusCode).toBe(200);
  });

  it('does not allow another user to update the request', async () => {
    const visitRequest = {
      userId: { toString: () => 'owner-1' },
      status: 'pending',
      save: jest.fn(),
    };
    mockFindById.mockResolvedValue(visitRequest);
    const response = makeResponse();

    await updateVisitRequest(
      {
        params: { id: 'visit-1' },
        body: { preferredTime: '12:30' },
        user: { id: 'user-1', role: 'user' },
      } as any,
      response as any,
      jest.fn()
    );

    expect(response.statusCode).toBe(403);
    expect(visitRequest.save).not.toHaveBeenCalled();
  });

  it('does not allow editing a request that is no longer pending', async () => {
    const visitRequest = {
      userId: { toString: () => 'user-1' },
      status: 'confirmed',
      save: jest.fn(),
    };
    mockFindById.mockResolvedValue(visitRequest);
    const response = makeResponse();

    await updateVisitRequest(
      {
        params: { id: 'visit-1' },
        body: { preferredTime: '12:30' },
        user: { id: 'user-1', role: 'user' },
      } as any,
      response as any,
      jest.fn()
    );

    expect(response.statusCode).toBe(400);
    expect(visitRequest.save).not.toHaveBeenCalled();
  });
});
