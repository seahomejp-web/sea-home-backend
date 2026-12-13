jest.mock('../models/user.model', () => ({
  __esModule: true,
  default: { findByIdAndUpdate: jest.fn() },
}));

import User from '../models/user.model';
import userRoutes from '../routes/user.routes';
import { updateOwnUserProfile } from '../controllers/user.controller';

const mockFindByIdAndUpdate = User.findByIdAndUpdate as jest.Mock;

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

describe('own user profile updates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers the authenticated profile update route', () => {
    const profileUpdateRoute = (userRoutes.stack as any[]).find(
      (layer) => layer.route?.path === '/profile' && layer.route.methods.put
    );

    expect(profileUpdateRoute).toBeDefined();
  });

  it('updates profile fields without allowing role or account ownership changes', async () => {
    const updatedUser = { _id: 'user-1', name: 'Updated Name', phone: '+81-90-0000-0001' };
    mockFindByIdAndUpdate.mockReturnValue({
      select: jest.fn().mockResolvedValue(updatedUser),
    });
    const response = makeResponse();

    await updateOwnUserProfile(
      {
        user: { id: 'user-1', role: 'user' },
        body: { name: 'Updated Name', phone: '+81-90-0000-0001', role: 'admin' },
      } as any,
      response as any
    );

    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      'user-1',
      { $set: { name: 'Updated Name', phone: '+81-90-0000-0001' } },
      { new: true, runValidators: true }
    );
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBe(updatedUser);
  });
});
