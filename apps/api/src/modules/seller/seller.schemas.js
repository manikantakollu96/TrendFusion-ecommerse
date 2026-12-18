const { z } = require('zod');

const gstNumber = z.union([
  z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN'),
  z.literal(''),
]);

const storeAddressSchema = z.object({
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(1).max(20),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
}).strict();

const profileUpdateSchema = z.object({
  shopName: z.string().trim().min(2).max(100).optional(),
  gstNumber: gstNumber.optional(),
  storeAddress: storeAddressSchema.nullable().optional(),
  contactEmail: z.union([z.string().trim().toLowerCase().email().max(254), z.literal('')]).optional(),
  contactPhone: z.string().trim().max(30).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one profile field to update.',
});

const logoUpdateSchema = z.object({
  logoUrl: z.union([
    z.string().trim().url().max(2048).refine((value) => {
      try {
        return new URL(value).protocol === 'https:';
      } catch (error) {
        return false;
      }
    }, 'Logo URL must use HTTPS'),
    z.literal(''),
  ]),
}).strict();

module.exports = { profileUpdateSchema, logoUpdateSchema };
