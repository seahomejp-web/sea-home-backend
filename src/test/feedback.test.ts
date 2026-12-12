jest.mock('../models/feedback.model', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
    find: jest.fn(),
  },
}));

import Feedback from '../models/feedback.model';
import { createFeedback, getMyFeedback } from '../controllers/feedback.controller';

const mockCreate = Feedback.create as jest.Mock;
const mockFind = Feedback.find as jest.Mock;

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

describe('authenticated user feedback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('createsFeedbackForAuthenticatedUser', async () => {
    const savedFeedback = {
      _id: 'feedback-1',
      user: 'user-1',
      subject: 'App feedback',
      category: 'suggestion',
      rating: 4.5,
    };
    mockCreate.mockResolvedValue(savedFeedback);
    const response = makeResponse();

    await createFeedback(
      {
        user: { id: 'user-1', role: 'user' },
        body: {
          user: 'attacker-1',
          subject: ' App feedback ',
          message: 'Please add dark mode.',
          category: 'suggestion',
          rating: 4.5,
        },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        user: 'user-1',
        subject: 'App feedback',
        category: 'suggestion',
        rating: 4.5,
      })
    );
    expect(response.body.data).toEqual(savedFeedback);
  });

  it('listsOnlyFeedbackOwnedByRequester', async () => {
    const feedbackItems = [{ _id: 'feedback-1', user: 'user-1' }];
    mockFind.mockReturnValue({
      sort: jest.fn().mockResolvedValue(feedbackItems),
    });
    const response = makeResponse();

    await getMyFeedback(
      { user: { id: 'user-1', role: 'user' }, query: { userId: 'other-user' } } as any,
      response as any
    );

    expect(mockFind).toHaveBeenCalledWith({ user: 'user-1' });
    expect(response.body.data).toEqual(feedbackItems);
  });

  it('rejectsInvalidFeedback', async () => {
    const response = makeResponse();

    await createFeedback(
      {
        user: { id: 'user-1', role: 'user' },
        body: {
          subject: 'App feedback',
          message: 'Please add dark mode.',
          category: 'suggestion',
          rating: 5.5,
        },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
