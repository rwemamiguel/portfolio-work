import { Router } from 'express';
import mongoose from 'mongoose';
import asyncHandler from './asyncHandler.js';
import slugify from './slugify.js';
import { requireAdmin } from '../middleware/auth.js';
import { formatZodError } from '../validation/schemas.js';

/**
 * crudRouter - the standard routes every list-type resource needs.
 *
 *   GET    /            public list (optionally filtered by publicFilter)
 *   GET    /admin/all   everything, including drafts (admin only; supports search/filter/pagination)
 *   PUT    /reorder     body { ids: [...] } saves a new order (admin only)
 *   POST   /            create (admin only, validated)
 *   PUT    /:id         update (admin only, validated)
 *   DELETE /:id         delete (admin only)
 *
 * options:
 *   sort           sort for public/admin lists
 *   populate       relations to fill in, e.g. 'skills'
 *   publicFilter   filter used by the public GET /
 *   publicSelect   fields to hide/show on the public GET /
 *   publicSort     optional sort override for public GET /
 *   slugFrom       field to build a slug from when none is given
 *   schema         zod schema used to validate create (and partial update)
 *   searchFields   fields matched by ?search=
 *   filterFields   fields that can be filtered exactly via query params
 *   prepare        function(data, existing) to tweak the data before saving
 *   afterDelete    function(id) to clean up related data
 *   adminPopulate  populate for admin list
 */

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readString(value, max = 200) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function parsePositiveInt(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const number = parseInt(value, 10);
  if (!Number.isFinite(number) || number < 1) return fallback;
  return number;
}

function findValueByPath(obj, path) {
  return path.split('.').reduce(function (acc, key) {
    return acc === null || acc === undefined ? undefined : acc[key];
  }, obj);
}

export default function crudRouter(Model, options = {}) {
  const router = Router();
  const sort = options.sort || { order: 1, createdAt: -1 };
  const searchFields = options.searchFields || [];
  const filterFields = options.filterFields || [];

  function applySelect(query, select) {
    if (select) query = query.select(select);
    return query;
  }

  function applyFilter(filter, query) {
    for (const field of filterFields) {
      const raw = query[field];
      if (typeof raw !== 'string' || raw === '') continue;
      const pathType = Model.schema.path(field);
      const instance = pathType && pathType.instance ? pathType.instance : '';
      if (instance === 'Boolean') {
        if (raw === 'true') filter[field] = true;
        else if (raw === 'false') filter[field] = false;
      } else if (instance === 'Number') {
        const number = Number(raw);
        if (Number.isFinite(number)) filter[field] = number;
      } else {
        filter[field] = readString(raw, 120);
      }
    }
    return filter;
  }

  function buildConditions(query) {
    const conditions = {};
    applyFilter(conditions, query);

    const search = readString(query.search, 120);
    if (search && searchFields.length > 0) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      conditions.$or = searchFields.map(function (field) {
        return { [field]: pattern };
      });
    }

    // optional exact id filter (useful for small admin lookups)
    const id = readString(query.id, 24);
    if (id && mongoose.isValidObjectId(id)) conditions._id = id;
    return conditions;
  }

  function hasListQuery(query) {
    const keys = ['page', 'limit', 'search', 'id'].concat(filterFields);
    return keys.some(function (key) {
      return Object.prototype.hasOwnProperty.call(query, key) && query[key] !== '';
    });
  }

  function findAll(filter, select, populate, sortValue) {
    let query = Model.find(filter).sort(sortValue || sort);
    query = applySelect(query, select);
    if (populate) query = query.populate(populate);
    return query;
  }

  // Removes fields a client must never set, builds the slug, runs the custom hook and validates.
  function cleanBody(body, existing) {
    const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const data = {};
    for (const [key, value] of Object.entries(source)) data[key] = value;
    delete data.id;
    delete data._id;
    delete data.createdAt;
    delete data.updatedAt;
    delete data.__v;

    if (options.slugFrom) {
      if (!existing) {
        if ((!data.slug || data.slug === '') && data[options.slugFrom]) {
          data.slug = slugify(data[options.slugFrom]);
        }
        if (!data.slug) {
          const error = new Error('A URL slug could not be generated. Enter one manually using lowercase letters, numbers and hyphens.');
          error.status = 400;
          throw error;
        }
      } else if (data.slug === '') {
        data.slug = slugify(data[options.slugFrom] || existing[options.slugFrom]);
      }
    }

    if (options.prepare) options.prepare(data, existing);

    if (options.schema) {
      const parsed = existing ? options.schema.partial().safeParse(data) : options.schema.safeParse(data);
      if (!parsed.success) {
        const error = new Error(formatZodError(parsed.error));
        error.status = 400;
        throw error;
      }
      return parsed.data;
    }
    return data;
  }

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      res.json(await findAll(options.publicFilter || {}, options.publicSelect, options.populate, options.publicSort));
    })
  );

  router.get(
    '/admin/all',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const conditions = buildConditions(req.query);
      if (!hasListQuery(req.query)) {
        const all = await findAll(conditions, null, options.adminPopulate || options.populate, options.adminSort || options.sort);
        return res.json(all);
      }
      const page = parsePositiveInt(req.query.page, 1);
      const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
      const [items, total] = await Promise.all([
        findAll(conditions, null, options.adminPopulate || options.populate, options.adminSort || options.sort)
          .skip((page - 1) * limit)
          .limit(limit),
        Model.countDocuments(conditions),
      ]);
      res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
    })
  );

  // Must be defined before '/:id' so "reorder" is not mistaken for an id
  router.put(
    '/reorder',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const ids = req.body && req.body.ids;
      if (!Array.isArray(ids) || ids.length > 500 || ids.some(function (id) { return typeof id !== 'string' || !mongoose.isValidObjectId(id); })) {
        return res.status(400).json({ error: 'ids must be an array of valid ids.' });
      }
      const operations = ids.map(function (id, index) {
        return { updateOne: { filter: { _id: id }, update: { $set: { order: index } } } };
      });
      if (operations.length > 0) await Model.bulkWrite(operations);
      res.json({ ok: true });
    })
  );

  router.post(
    '/',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = cleanBody(req.body, null);
      if (data.order === undefined) data.order = await Model.countDocuments();
      const created = await Model.create(data);
      if (options.populate) await created.populate(options.populate);
      res.status(201).json(created);
    })
  );

  router.put(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
      const existing = await Model.findById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Not found.' });
      const data = cleanBody(req.body, existing);
      let query = Model.findByIdAndUpdate(req.params.id, data, { returnDocument: 'after', runValidators: true });
      if (options.populate) query = query.populate(options.populate);
      res.json(await query);
    })
  );

  router.delete(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
      const removed = await Model.findByIdAndDelete(req.params.id);
      if (!removed) return res.status(404).json({ error: 'Not found.' });
      if (options.afterDelete) await options.afterDelete(req.params.id);
      res.json({ ok: true });
    })
  );

  return router;
}

export { escapeRegex, readString, parsePositiveInt, findValueByPath };
