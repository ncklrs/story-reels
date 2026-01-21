import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Decimal } from '@prisma/client/runtime/library';
import { calculateCreditCost } from '../../lib/pricing';

/**
 * Credit Service Unit Tests
 *
 * Tests for the credit system operations:
 * - Balance queries and creation
 * - Credit reservation
 * - Credit consumption
 * - Credit release
 * - Pricing calculations
 */

// Mock the prisma client - use hoisted fn for factory
vi.mock('@/lib/db', () => {
  const mockPrismaInstance = {
    creditBalance: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    creditTransaction: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  return { prisma: mockPrismaInstance };
});

// Import after mocking
import {
  getBalance,
  calculateRequiredCredits,
  reserveCredits,
  consumeCredits,
  releaseCredits,
  addCredits,
  checkSufficientCredits,
} from '../../lib/services/credit-service';

// Import the mocked prisma for test assertions
import { prisma as mockPrisma } from '@/lib/db';

describe('Credit Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('getBalance', () => {
    it('should return existing balance for a user', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(50),
        reservedCredits: new Decimal(10),
        lifetimeCreditsUsed: new Decimal(100),
      };

      vi.mocked(mockPrisma.creditBalance.findUnique).mockResolvedValue(mockBalance);

      const result = await getBalance('user-1');

      expect(mockPrisma.creditBalance.findUnique).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
      expect(result).toEqual({
        availableCredits: 50,
        reservedCredits: 10,
        lifetimeCreditsUsed: 100,
      });
    });

    it('should create new balance with 0 credits if not exists', async () => {
      const newBalance = {
        id: 'balance-new',
        userId: 'user-new',
        availableCredits: new Decimal(0),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      vi.mocked(mockPrisma.creditBalance.findUnique).mockResolvedValue(null);
      vi.mocked(mockPrisma.creditBalance.create).mockResolvedValue(newBalance);

      const result = await getBalance('user-new');

      expect(mockPrisma.creditBalance.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-new',
          availableCredits: 0,
          reservedCredits: 0,
          lifetimeCreditsUsed: 0,
        },
      });
      expect(result).toEqual({
        availableCredits: 0,
        reservedCredits: 0,
        lifetimeCreditsUsed: 0,
      });
    });
  });

  describe('calculateRequiredCredits', () => {
    it('should calculate credits for LTX (1x multiplier)', () => {
      // 30 seconds = 1 minute = 1 credit
      expect(calculateRequiredCredits('ltx', 30)).toBe(1);
      // 60 seconds = 1 minute = 1 credit
      expect(calculateRequiredCredits('ltx', 60)).toBe(1);
      // 61 seconds = 2 minutes (rounded up) = 2 credits
      expect(calculateRequiredCredits('ltx', 61)).toBe(2);
      // 90 seconds = 2 minutes = 2 credits
      expect(calculateRequiredCredits('ltx', 90)).toBe(2);
    });

    it('should calculate credits for Veo (1x multiplier)', () => {
      expect(calculateRequiredCredits('veo', 30)).toBe(1);
      expect(calculateRequiredCredits('veo', 120)).toBe(2);
    });

    it('should calculate credits for Sora (5x multiplier)', () => {
      // 30 seconds = 1 minute = 5 credits
      expect(calculateRequiredCredits('sora', 30)).toBe(5);
      // 60 seconds = 1 minute = 5 credits
      expect(calculateRequiredCredits('sora', 60)).toBe(5);
      // 90 seconds = 2 minutes = 10 credits
      expect(calculateRequiredCredits('sora', 90)).toBe(10);
    });

    it('should calculate credits for Sora Pro (10x multiplier)', () => {
      // 30 seconds = 1 minute = 10 credits
      expect(calculateRequiredCredits('sora-pro', 30)).toBe(10);
      // 60 seconds = 1 minute = 10 credits
      expect(calculateRequiredCredits('sora-pro', 60)).toBe(10);
      // 90 seconds = 2 minutes = 20 credits
      expect(calculateRequiredCredits('sora-pro', 90)).toBe(20);
    });

    it('should round up to nearest minute', () => {
      // 1 second = 1 minute (rounded up) = 1 credit for LTX
      expect(calculateRequiredCredits('ltx', 1)).toBe(1);
      // 59 seconds = 1 minute = 1 credit
      expect(calculateRequiredCredits('ltx', 59)).toBe(1);
      // 61 seconds = 2 minutes = 2 credits
      expect(calculateRequiredCredits('ltx', 61)).toBe(2);
    });
  });

  describe('reserveCredits', () => {
    it('should decrement available and increment reserved credits', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(50),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      // Mock transaction to execute callback
      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            update: vi.fn().mockResolvedValue(mockBalance),
          },
          creditTransaction: {
            create: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(txMock);
      });

      await reserveCredits('user-1', 10, 'job-1');

      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('should throw error when insufficient credits', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(5),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            update: vi.fn(),
          },
          creditTransaction: {
            create: vi.fn(),
          },
        };
        return callback(txMock);
      });

      await expect(reserveCredits('user-1', 10, 'job-1')).rejects.toThrow(
        'Insufficient credits'
      );
    });

    it('should throw error when no balance exists', async () => {
      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(null),
            update: vi.fn(),
          },
          creditTransaction: {
            create: vi.fn(),
          },
        };
        return callback(txMock);
      });

      await expect(reserveCredits('user-1', 10, 'job-1')).rejects.toThrow(
        'No credit balance found'
      );
    });
  });

  describe('consumeCredits', () => {
    it('should decrement reserved and increment lifetime used', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(40),
        reservedCredits: new Decimal(10),
        lifetimeCreditsUsed: new Decimal(100),
      };

      let updateCalled = false;
      let transactionCreated = false;

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            update: vi.fn().mockImplementation(() => {
              updateCalled = true;
              return Promise.resolve(mockBalance);
            }),
          },
          creditTransaction: {
            create: vi.fn().mockImplementation(() => {
              transactionCreated = true;
              return Promise.resolve({});
            }),
          },
        };
        return callback(txMock);
      });

      await consumeCredits('user-1', 10, 'job-1');

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(updateCalled).toBe(true);
      expect(transactionCreated).toBe(true);
    });

    it('should warn but not fail when consuming more than reserved', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(40),
        reservedCredits: new Decimal(5),
        lifetimeCreditsUsed: new Decimal(100),
      };

      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            update: vi.fn().mockResolvedValue(mockBalance),
          },
          creditTransaction: {
            create: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(txMock);
      });

      // Should not throw, even though we're consuming 10 but only 5 reserved
      await consumeCredits('user-1', 10, 'job-1');

      expect(consoleSpy).toHaveBeenCalledWith(
        '[CreditService] Consuming more than reserved',
        expect.any(Object)
      );

      consoleSpy.mockRestore();
    });
  });

  describe('releaseCredits', () => {
    it('should return credits from reserved to available', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(40),
        reservedCredits: new Decimal(10),
        lifetimeCreditsUsed: new Decimal(100),
      };

      let updateData: any = null;

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            update: vi.fn().mockImplementation((args) => {
              updateData = args.data;
              return Promise.resolve(mockBalance);
            }),
          },
          creditTransaction: {
            create: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(txMock);
      });

      await releaseCredits('user-1', 10, 'job-1');

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      // Verify the update decrements reserved and increments available
      expect(updateData).toEqual({
        reservedCredits: { decrement: expect.any(Decimal) },
        availableCredits: { increment: expect.any(Decimal) },
      });
    });

    it('should throw error when no balance exists', async () => {
      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(null),
            update: vi.fn(),
          },
          creditTransaction: {
            create: vi.fn(),
          },
        };
        return callback(txMock);
      });

      await expect(releaseCredits('user-1', 10, 'job-1')).rejects.toThrow(
        'No credit balance found'
      );
    });
  });

  describe('addCredits', () => {
    it('should increment available credits for existing user', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(50),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      let updateData: any = null;
      let transactionData: any = null;

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(mockBalance),
            create: vi.fn(),
            update: vi.fn().mockImplementation((args) => {
              updateData = args.data;
              return Promise.resolve(mockBalance);
            }),
          },
          creditTransaction: {
            create: vi.fn().mockImplementation((args) => {
              transactionData = args.data;
              return Promise.resolve({});
            }),
          },
        };
        return callback(txMock);
      });

      await addCredits('user-1', 100, 'payg_purchase', 'pi_123', 'Purchased 100 credits');

      expect(updateData).toEqual({
        availableCredits: { increment: expect.any(Decimal) },
      });
      expect(transactionData.type).toBe('payg_purchase');
      expect(transactionData.stripePaymentId).toBe('pi_123');
    });

    it('should create balance if not exists', async () => {
      let createCalled = false;

      vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
        const txMock = {
          creditBalance: {
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockImplementation(() => {
              createCalled = true;
              return Promise.resolve({
                id: 'new-balance',
                userId: 'new-user',
                availableCredits: new Decimal(0),
                reservedCredits: new Decimal(0),
                lifetimeCreditsUsed: new Decimal(0),
              });
            }),
            update: vi.fn().mockResolvedValue({}),
          },
          creditTransaction: {
            create: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(txMock);
      });

      await addCredits('new-user', 50, 'subscription_grant');

      expect(createCalled).toBe(true);
    });
  });

  describe('checkSufficientCredits', () => {
    it('should return sufficient=true when balance >= required', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(50),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      vi.mocked(mockPrisma.creditBalance.findUnique).mockResolvedValue(mockBalance);

      // 30 seconds of LTX = 1 credit required
      const result = await checkSufficientCredits('user-1', 'ltx', 30);

      expect(result.sufficient).toBe(true);
      expect(result.required).toBe(1);
      expect(result.available).toBe(50);
      expect(result.shortfall).toBe(0);
    });

    it('should return sufficient=false when balance < required', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(3),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      vi.mocked(mockPrisma.creditBalance.findUnique).mockResolvedValue(mockBalance);

      // 30 seconds of Sora = 5 credits required
      const result = await checkSufficientCredits('user-1', 'sora', 30);

      expect(result.sufficient).toBe(false);
      expect(result.required).toBe(5);
      expect(result.available).toBe(3);
      expect(result.shortfall).toBe(2);
    });

    it('should calculate shortfall correctly for Sora Pro', async () => {
      const mockBalance = {
        id: 'balance-1',
        userId: 'user-1',
        availableCredits: new Decimal(8),
        reservedCredits: new Decimal(0),
        lifetimeCreditsUsed: new Decimal(0),
      };

      vi.mocked(mockPrisma.creditBalance.findUnique).mockResolvedValue(mockBalance);

      // 30 seconds of Sora Pro = 10 credits required
      const result = await checkSufficientCredits('user-1', 'sora-pro', 30);

      expect(result.sufficient).toBe(false);
      expect(result.required).toBe(10);
      expect(result.available).toBe(8);
      expect(result.shortfall).toBe(2);
    });
  });

  describe('calculateCreditCost (from pricing.ts)', () => {
    it('should throw for unknown provider', () => {
      expect(() => calculateCreditCost('unknown' as any, 60)).toThrow(
        'Unknown provider: unknown'
      );
    });

    it('should handle edge case of 0 seconds', () => {
      // 0 seconds rounds up to 0 minutes, so 0 credits
      // Math.ceil(0 / 60) = 0
      expect(calculateCreditCost('ltx', 0)).toBe(0);
    });
  });
});

describe('Credit System Race Conditions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should not over-reserve credits during concurrent requests', async () => {
    // This test simulates a race condition scenario
    // In production, the Prisma transaction with row-level locking prevents this
    // Here we verify the service correctly checks balance before reserving

    const mockBalance = {
      id: 'balance-1',
      userId: 'user-1',
      availableCredits: new Decimal(10),
      reservedCredits: new Decimal(0),
      lifetimeCreditsUsed: new Decimal(0),
    };

    let reservationCount = 0;

    vi.mocked(mockPrisma.$transaction).mockImplementation(async (callback: any) => {
      // Simulate the balance being read
      const currentAvailable = mockBalance.availableCredits.minus(
        new Decimal(reservationCount * 8)
      );

      const txMock = {
        creditBalance: {
          findUnique: vi.fn().mockResolvedValue({
            ...mockBalance,
            availableCredits: currentAvailable,
          }),
          update: vi.fn().mockImplementation(() => {
            reservationCount++;
            return Promise.resolve(mockBalance);
          }),
        },
        creditTransaction: {
          create: vi.fn().mockResolvedValue({}),
        },
      };

      return callback(txMock);
    });

    // First reservation of 8 credits should succeed
    await reserveCredits('user-1', 8, 'job-1');
    expect(reservationCount).toBe(1);

    // Second reservation of 8 credits should fail (only 2 left)
    await expect(reserveCredits('user-1', 8, 'job-2')).rejects.toThrow(
      'Insufficient credits'
    );
  });
});
