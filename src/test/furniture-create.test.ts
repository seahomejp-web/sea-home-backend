jest.mock('../models/furniture.model', () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));

jest.mock('../models/furniture-vendor.model', () => ({
  __esModule: true,
  default: { findById: jest.fn() },
}));

import Furniture from '../models/furniture.model';
import FurnitureVendor from '../models/furniture-vendor.model';
import { createFurniture } from '../controllers/furniture.controller';

const mockCreateFurniture = Furniture.create as jest.Mock;
const mockFindVendor = FurnitureVendor.findById as jest.Mock;

describe('create furniture for a dedicated vendor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the dedicated vendor account when the token role is furniture_vendor', async () => {
    mockFindVendor.mockResolvedValue({
      _id: 'vendor-1',
      companyName: 'Sample Furniture',
      email: 'vendor@example.test',
      rating: 4,
    });
    mockCreateFurniture.mockResolvedValue({ _id: 'furniture-1' });
    const response = {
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
    };

    await createFurniture(
      {
        user: { id: 'vendor-1', role: 'furniture_vendor' },
        body: { name: 'Sample chair' },
      } as any,
      response as any
    );

    expect(response.statusCode).toBe(201);
    expect(mockFindVendor).toHaveBeenCalledWith('vendor-1');
    expect(mockCreateFurniture).toHaveBeenCalledWith({
      name: 'Sample chair',
      vendor: {
        _id: 'vendor-1',
        companyName: 'Sample Furniture',
        email: 'vendor@example.test',
        rating: 4,
      },
    });
  });
});
