jest.mock('../models/inquiry.model', () => ({
  __esModule: true,
  default: { findById: jest.fn() },
}));

jest.mock('../utils/socket', () => ({
  getSocketIO: () => ({ to: () => ({ emit: jest.fn() }) }),
}));

import Inquiry from '../models/inquiry.model';
import inquiryRoutes from '../routes/inquiry.routes';
import { replyToInquiry } from '../controllers/inquiry.controller';

const mockFindById = Inquiry.findById as jest.Mock;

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

describe('inquiry replies', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers a reply endpoint', () => {
    const replyRoute = (inquiryRoutes.stack as any[]).find(
      (layer) => layer.route?.path === '/:id/reply'
    );

    expect(replyRoute?.route?.methods.post).toBe(true);
  });

  it('persists a company reply and marks the inquiry replied', async () => {
    const inquiry: any = {
      apartment: { company: { toString: () => 'company-1' } },
      user: 'user-1',
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(inquiry),
    });
    const response = makeResponse();

    await replyToInquiry(
      {
        params: { id: 'inquiry-1' },
        body: { reply: 'The apartment is available.' },
        user: { id: 'company-1', role: 'company' },
      } as any,
      response as any
    );

    expect(inquiry.save).toHaveBeenCalled();
    expect(inquiry).toMatchObject({
      reply: 'The apartment is available.',
      status: 'replied',
    });
    expect(inquiry.repliedAt).toBeInstanceOf(Date);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('rejects a reply from a company that does not own the apartment', async () => {
    const inquiry = {
      apartment: { company: { toString: () => 'other-company' } },
      save: jest.fn(),
    };
    mockFindById.mockReturnValue({
      populate: jest.fn().mockResolvedValue(inquiry),
    });
    const response = makeResponse();

    await replyToInquiry(
      {
        params: { id: 'inquiry-1' },
        body: { reply: 'Not authorized.' },
        user: { id: 'company-1', role: 'company' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(inquiry.save).not.toHaveBeenCalled();
  });

  it('rejects an empty reply', async () => {
    const response = makeResponse();

    await replyToInquiry(
      {
        params: { id: 'inquiry-1' },
        body: { reply: '  ' },
        user: { id: 'company-1', role: 'company' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(400);
    expect(mockFindById).not.toHaveBeenCalled();
  });
});
