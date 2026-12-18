const { z } = require('zod');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid address ID');
const phone = z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid mobile number in international format');
const profileSchema = z.object({ name: z.string().trim().min(2).max(120) }).strict();
const mobileSchema = z.object({ phone }).strict();
const addressFields = {
  label: z.enum(['Home', 'Office', 'Other']).default('Home'),
  recipientName: z.string().trim().min(2).max(120),
  phone,
  line1: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(2).max(20),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
};
const createAddressSchema = z.object({ ...addressFields, isDefault: z.boolean().optional().default(false) }).strict();
const updateAddressSchema = z.object({
  label: addressFields.label.optional(), recipientName: addressFields.recipientName.optional(), phone: phone.optional(),
  line1: addressFields.line1.optional(), line2: addressFields.line2.optional(), city: addressFields.city.optional(),
  state: addressFields.state.optional(), postalCode: addressFields.postalCode.optional(), countryCode: addressFields.countryCode.optional(),
  isDefault: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one address field to update.');
const addressParamsSchema = z.object({ addressId: objectId }).strict();

module.exports = { profileSchema, mobileSchema, createAddressSchema, updateAddressSchema, addressParamsSchema };
