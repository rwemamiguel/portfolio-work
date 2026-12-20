import Experience from '../models/Experience.js';
import crudRouter from '../lib/crudRouter.js';
import { experienceSchema } from '../validation/schemas.js';

// Work experience, shown in the order set in the admin panel.
export default crudRouter(Experience, {
  schema: experienceSchema,
  searchFields: ['role', 'company', 'description', 'technologies'],
  filterFields: ['current'],
  prepare: function (data) {
    if (data.current) data.endDate = '';
    if (data.technologies) data.technologies = Array.from(new Set(data.technologies.map((item) => item.trim()).filter(Boolean)));
  },
});
