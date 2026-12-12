jest.mock('../models/withdrawal-request.model', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
    find: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));

import WithdrawalRequest from '../models/withdrawal-request.model';
import {
  createWithdrawalRequest,
  getAdminWithdrawalRequests,
  getMyWithdrawalRequests,
  reviewWithdrawalRequest,
} from '../controllers/withdrawal.controller';

const mockCreate = WithdrawalRequest.create as jest.Mock;
const mockFind = WithdrawalRequest.find as jest.Mock;
const mockFindById = WithdrawalRequest.findById as jest.Mock;
const mockFindOneAndUpdate = WithdrawalRequest.findOneAndUpdate as jest.Mock;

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

const createRequest = (overrides: Record<string, unknown> = {}) => ({
  user: { id: 'user-1', role: 'user' },
  body: {
    amount: 5000,
    method: 'bank',
    accountDetails: 'Bank account ending 1234',
    ...overrides,
  },
});

describe('withdrawal requests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('createsPendingWithdrawalForAuthenticatedOwner', async () => {
    const savedRequest = {
      _id: '507f1f77bcf86cd799439011',
      user: 'user-1',
      amount: 5000,
      method: 'bank',
      accountDetails: 'Bank account ending 1234',
      status: 'pending',
    };
    mockCreate.mockResolvedValue(savedRequest);
    const response = makeResponse();

    await createWithdrawalRequest(
      {
        ...createRequest({
          user: 'attacker-1',
          status: 'approved',
        }),
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        user: 'user-1',
        activeOwner: 'user-1',
        amount: 5000,
        method: 'bank',
        accountDetails: 'Bank account ending 1234',
      })
    );
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('status');
    expect(response.body.data).toEqual(savedRequest);
  });

  it('rejectsInvalidAmountsAndMethods', async () => {
    for (const body of [
      { amount: 4999 },
      { amount: 'not-a-number' },
      { method: 'cash' },
      { accountDetails: '   ' },
    ]) {
      const response = makeResponse();
      await createWithdrawalRequest(
        createRequest(body) as any,
        response as any
      );
      expect(response.statusCode).toBe(400);
    }

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('allowsOnlyOneNonTerminalRequest', async () => {
    mockCreate.mockRejectedValue({ code: 11000 });
    const response = makeResponse();

    await createWithdrawalRequest(createRequest() as any, response as any);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toMatch(/pending or approved/i);
  });

  it('declaresAUniqueActiveOwnerIndexForConcurrentRequests', () => {
    const actualModel = jest.requireActual('../models/withdrawal-request.model').default;
    const hasUniqueActiveOwnerIndex = actualModel.schema.indexes().some(
      ([keys, options]: [Record<string, number>, { unique?: boolean; sparse?: boolean }]) =>
        keys.activeOwner === 1 && options.unique === true && options.sparse === true
    );
    const request = new actualModel({
      user: '507f1f77bcf86cd799439011',
      activeOwner: '507f1f77bcf86cd799439011',
      amount: 5000,
      method: 'bank',
      accountDetails: 'private',
    });

    expect(hasUniqueActiveOwnerIndex).toBe(true);
    expect(request.toJSON()).not.toHaveProperty('activeOwner');
  });

  it('concurrentSubmissionsCreateOnlyOneOutstandingRequest', async () => {
    mockCreate
      .mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439011', status: 'pending' })
      .mockRejectedValueOnce({ code: 11000 });
    const firstResponse = makeResponse();
    const secondResponse = makeResponse();

    await Promise.all([
      createWithdrawalRequest(createRequest() as any, firstResponse as any),
      createWithdrawalRequest(createRequest() as any, secondResponse as any),
    ]);

    expect([firstResponse.statusCode, secondResponse.statusCode].sort()).toEqual([201, 400]);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('isolatesOwnerHistoryAndAccountDetails', async () => {
    const requests = [{ _id: 'withdrawal-1', user: 'user-1', accountDetails: 'Private details' }];
    const sort = jest.fn().mockResolvedValue(requests);
    mockFind.mockReturnValue({ sort });
    const response = makeResponse();

    await getMyWithdrawalRequests(
      { user: { id: 'user-1', role: 'user' }, query: { userId: 'other-user' } } as any,
      response as any
    );

    expect(mockFind).toHaveBeenCalledWith({ user: 'user-1' });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(response.body.data).toEqual(requests);
  });

  it('restrictsReviewToAdmins', async () => {
    const response = makeResponse();
    const reviewResponse = makeResponse();

    await getAdminWithdrawalRequests(
      { user: { id: 'user-1', role: 'user' } } as any,
      response as any
    );
    await reviewWithdrawalRequest(
      {
        user: { id: 'user-1', role: 'user' },
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'approved' },
      } as any,
      reviewResponse as any
    );

    expect(response.statusCode).toBe(403);
    expect(reviewResponse.statusCode).toBe(403);
    expect(mockFind).not.toHaveBeenCalled();
    expect(mockFindById).not.toHaveBeenCalled();
  });

  it('enforcesWithdrawalTransitions', async () => {
    mockFindById
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ status: 'approved' });
    mockFindOneAndUpdate
      .mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439011', status: 'approved' })
      .mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439011', status: 'rejected' })
      .mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439011', status: 'completed' });
    const invalidResponse = makeResponse();
    const approvedResponse = makeResponse();
    const rejectedResponse = makeResponse();
    const completedResponse = makeResponse();

    await reviewWithdrawalRequest(
      {
        user: { id: 'admin-1', role: 'admin' },
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'completed' },
      } as any,
      invalidResponse as any
    );
    await reviewWithdrawalRequest(
      {
        user: { id: 'admin-1', role: 'admin' },
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'approved' },
      } as any,
      approvedResponse as any
    );
    await reviewWithdrawalRequest(
      {
        user: { id: 'admin-1', role: 'admin' },
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'rejected' },
      } as any,
      rejectedResponse as any
    );
    await reviewWithdrawalRequest(
      {
        user: { id: 'admin-1', role: 'admin' },
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'completed' },
      } as any,
      completedResponse as any
    );

    expect(invalidResponse.statusCode).toBe(400);
    expect(approvedResponse.statusCode).toBe(200);
    expect(rejectedResponse.statusCode).toBe(200);
    expect(completedResponse.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { _id: '507f1f77bcf86cd799439011', status: 'pending' },
      { $set: { status: 'approved' } },
      { new: true, runValidators: true }
    );
    expect(mockFindOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      { _id: '507f1f77bcf86cd799439011', status: 'pending' },
      { $set: { status: 'rejected' }, $unset: { activeOwner: 1 } },
      { new: true, runValidators: true }
    );
    expect(mockFindOneAndUpdate).toHaveBeenNthCalledWith(
      3,
      { _id: '507f1f77bcf86cd799439011', status: 'approved' },
      { $set: { status: 'completed' }, $unset: { activeOwner: 1 } },
      { new: true, runValidators: true }
    );
  });
});
