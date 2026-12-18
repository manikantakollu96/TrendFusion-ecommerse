const { User } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');

function fail(status, message, code) { throw new ApiError(status, message, [], code); }
function profileDto(user) {
  return { id: String(user._id), name: user.name, email: user.email, phone: user.phone || '', role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt), createdAt: user.createdAt, updatedAt: user.updatedAt };
}
function addressDto(address) {
  return { id: String(address._id), label: address.label, recipientName: address.recipientName, phone: address.phone,
    line1: address.line1, line2: address.line2 || '', city: address.city, state: address.state,
    postalCode: address.postalCode, countryCode: address.countryCode, isDefault: Boolean(address.isDefault) };
}
async function loadCustomer(userId) {
  const user = await User.findOne({ _id: userId, role: 'USER' });
  if (!user) fail(404, 'Customer profile not found.', 'CUSTOMER_NOT_FOUND');
  return user;
}
async function getProfile(userId) { return profileDto(await loadCustomer(userId)); }
async function updateProfile(userId, changes) {
  const user = await loadCustomer(userId);
  user.name = changes.name;
  await user.save();
  return profileDto(user);
}
async function updateMobile(userId, phone) {
  const user = await loadCustomer(userId);
  user.phone = phone;
  await user.save();
  return profileDto(user);
}
async function listAddresses(userId) {
  const user = await loadCustomer(userId);
  return { items: user.addresses.map(addressDto).sort((a, b) => Number(b.isDefault) - Number(a.isDefault)) };
}
async function addAddress(userId, input) {
  const user = await loadCustomer(userId);
  const makeDefault = input.isDefault || user.addresses.length === 0;
  if (makeDefault) user.addresses.forEach((address) => { address.isDefault = false; });
  user.addresses.push({ ...input, isDefault: makeDefault });
  await user.save();
  return { address: addressDto(user.addresses[user.addresses.length - 1]) };
}
async function updateAddress(userId, addressId, changes) {
  const user = await loadCustomer(userId);
  const address = user.addresses.id(addressId);
  if (!address) fail(404, 'Address not found.', 'ADDRESS_NOT_FOUND');
  if (changes.isDefault === false && address.isDefault) {
    fail(400, 'Choose another default address before unsetting this one.', 'DEFAULT_ADDRESS_REQUIRED');
  }
  if (changes.isDefault) user.addresses.forEach((item) => { item.isDefault = String(item._id) === String(addressId); });
  for (const [key, value] of Object.entries(changes)) {
    if (key !== 'isDefault') address[key] = value;
  }
  await user.save();
  return { address: addressDto(address) };
}
async function deleteAddress(userId, addressId) {
  const user = await loadCustomer(userId);
  const address = user.addresses.id(addressId);
  if (!address) fail(404, 'Address not found.', 'ADDRESS_NOT_FOUND');
  const wasDefault = address.isDefault;
  address.deleteOne();
  if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;
  await user.save();
  return { deletedId: addressId, defaultAddressId: user.addresses.find((item) => item.isDefault)?._id?.toString() || null };
}
async function setDefaultAddress(userId, addressId) {
  const user = await loadCustomer(userId);
  const address = user.addresses.id(addressId);
  if (!address) fail(404, 'Address not found.', 'ADDRESS_NOT_FOUND');
  user.addresses.forEach((item) => { item.isDefault = String(item._id) === String(addressId); });
  await user.save();
  return { address: addressDto(address) };
}

module.exports = { getProfile, updateProfile, updateMobile, listAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress };
