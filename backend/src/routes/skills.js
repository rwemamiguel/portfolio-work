import Skill from '../models/Skill.js';
import Project from '../models/Project.js';
import crudRouter from '../lib/crudRouter.js';
import { skillSchema } from '../validation/schemas.js';

export default crudRouter(Skill, {
  sort: { order: 1, createdAt: 1 },
  schema: skillSchema,
  searchFields: ['name', 'category'],
  filterFields: ['category', 'featured'],
  // When a skill is deleted, also remove it from every project that used it.
  afterDelete: async function (id) {
    await Project.updateMany({}, { $pull: { skills: id } });
  },
});
