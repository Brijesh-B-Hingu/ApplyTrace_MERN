// Helper used by controllers to load one document that belongs to the signed-in user.
import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';

// Finds a document by id AND owner. Someone else's id returns 404 (not 403), so
// the API never reveals that another user's record exists.
export async function findOwned(Model, id, ownerId, label = 'Record') {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, `${label} not found`);
  const doc = await Model.findOne({ _id: id, owner: ownerId });
  if (!doc) throw new ApiError(404, `${label} not found`);
  return doc;
}
