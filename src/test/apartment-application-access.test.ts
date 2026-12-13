jest.mock('../models/apartment-application.model', () => ({
  __esModule: true,
  default: {
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
  },
}));

import ApartmentApplication from '../models/apartment-application.model';
import {
  deleteApartmentApplication,
  getAllApartmentApplications,
  getApartmentApplicationById,
  updateApartmentApplicationStatus,
} from '../controllers/apartment-application.controller';

const mockFind = ApartmentApplication.find as jest.Mock;
const mockFindById = ApartmentApplication.findById as jest.Mock;
const mockFindByIdAndUpdate = ApartmentApplication.findByIdAndUpdate as jest.Mock;
const mockFindByIdAndDelete = ApartmentApplication.findByIdAndDelete as jest.Mock;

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

const makeApplicationQuery = (application: any) => {
  const query: any = {
    populate: jest.fn(() => query),
    then: (resolve: (value: any) => unknown) => Promise.resolve(application).then(resolve),
  };
  return query;
};

describe('apartment application access', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not expose the global application list to company accounts', async () => {
    const response = makeResponse();

    await getAllApartmentApplications(
      { user: { id: 'company-1', role: 'company' } } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(mockFind).not.toHaveBeenCalled();
  });

  it('does not return an application owned by another company', async () => {
    mockFindById.mockReturnValue(makeApplicationQuery({
      user: 'user-1',
      apartment: { company: 'company-1' },
    }));
    const response = makeResponse();

    await getApartmentApplicationById(
      { params: { id: 'application-1' }, user: { id: 'company-2', role: 'company' } } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
  });

  it('does not allow a different company to change application status', async () => {
    mockFindById.mockReturnValue(makeApplicationQuery({
      user: 'user-1',
      apartment: { company: 'company-1' },
    }));
    const response = makeResponse();

    await updateApartmentApplicationStatus(
      {
        params: { id: 'application-1' },
        body: { status: 'approved' },
        user: { id: 'company-2', role: 'company' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(mockFindByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('restricts application deletion to admins', async () => {
    const response = makeResponse();

    await deleteApartmentApplication(
      { params: { id: 'application-1' }, user: { id: 'user-1', role: 'user' } } as any,
      response as any
    );

    expect(response.statusCode).toBe(403);
    expect(mockFindByIdAndDelete).not.toHaveBeenCalled();
  });
});
