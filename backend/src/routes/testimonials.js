import Testimonial from '../models/Testimonial.js';
import crudRouter from '../lib/crudRouter.js';
import { testimonialSchema } from '../validation/schemas.js';

export default crudRouter(Testimonial, {
  sort: { order: 1, createdAt: 1 },
  schema: testimonialSchema,
  publicFilter: { published: { $ne: false } },
  searchFields: ['quote', 'authorName', 'authorRole'],
  filterFields: ['published'],
});
