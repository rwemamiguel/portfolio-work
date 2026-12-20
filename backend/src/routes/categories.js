import BlogCategory from '../models/BlogCategory.js';
import crudRouter from '../lib/crudRouter.js';
import { categorySchema } from '../validation/schemas.js';

export default crudRouter(BlogCategory, {
  sort: { order: 1, name: 1 },
  slugFrom: 'name',
  schema: categorySchema,
  searchFields: ['name', 'description'],
});
