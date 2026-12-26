import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import FieldForm from './FieldForm.jsx';
import { ResourceListSkeleton } from '../components/Skeleton.jsx';

// The list + add/edit screen used by Projects, Skills, Experience, Blog and Testimonials.
export default function ResourceManager({ config }) {
  const [items, setItems] = useState([]);
  const [lookups, setLookups] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = list, null = new item, object = editing it
  const [query, setQuery] = useState('');

  async function load() {
    try {
      setItems(await config.api.listAll());
      if (config.needs) {
        const loaded = {};
        for (const name of config.needs) loaded[name] = await api.resources[name].listAll();
        setLookups(loaded);
      }
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(function () { load(); }, []);

  async function save(payload) {
    if (editing) await config.api.update(editing.id, payload);
    else await config.api.create(payload);
    setEditing(undefined);
    await load();
  }

  async function remove(item) {
    if (!window.confirm('Delete this ' + config.singular + '?')) return;
    try {
      await config.api.remove(item.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function duplicate(item) {
    try {
      await config.api.create(config.copy(item));
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Swap with the neighbour, show it right away, then save the new order
  async function move(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    const moved = next[index];
    next[index] = next[target];
    next[target] = moved;
    setItems(next);
    try {
      await config.api.reorder(next.map(function (item) { return item.id; }));
    } catch (err) {
      setError(err.message);
      load();
    }
  }

  if (editing !== undefined) {
    return (
      <div className="animate-enter">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal/15 bg-mint-soft px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-teal-deep">
          {editing ? 'Editing' : 'New'} {config.singular}
        </p>
        <FieldForm
          fields={config.fields}
          initial={editing || undefined}
          lookups={lookups}
          onSubmit={save}
          onCancel={function () { setEditing(undefined); }}
          submitLabel={'Save ' + config.singular}
        />
      </div>
    );
  }

  const searching = query.trim() !== '';
  const visible = items.filter(function (item) {
    return config.rowTitle(item).toLowerCase().indexOf(query.toLowerCase()) !== -1;
  });

  return (
    <div className="animate-enter">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={function () { setEditing(null); }}
          className="btn-primary"
        >
          + New {config.singular}
        </button>
        {items.length > 5 && (
          <input
            value={query}
            onChange={function (e) { setQuery(e.target.value); }}
            placeholder={'Search ' + config.title.toLowerCase() + '...'}
            className="input-sm min-w-[180px] flex-1 sm:max-w-xs"
          />
        )}
        <span className="chip ml-auto">{items.length} total</span>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs text-error">{error}</p>}

      {loading ? (
        <ResourceListSkeleton rows={4} />
      ) : items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-secondgrey bg-surface-1/70 px-6 py-14 text-center text-sm text-lightgrey">
          Nothing here yet. Add your first {config.singular}.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1 shadow-card">
          {visible.map(function (item, index) {
            return (
              <div key={item.id} className="flex flex-wrap items-center gap-3 border-b border-secondgrey/70 px-4 py-3.5 transition-colors last:border-b-0 hover:bg-mint-soft/30 sm:flex-nowrap sm:gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-surface-0 font-mono text-[10px] text-lightgrey">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-whitish">{config.rowTitle(item)}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-lightgrey">{config.rowSubtitle(item)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  {config.reorderable && (
                    <span className="mr-1 flex gap-1">
                      <button type="button" title="Move up" aria-label="Move up" disabled={searching || index === 0} onClick={function () { move(index, -1); }} className="grid h-7 w-7 place-items-center rounded-lg border border-secondgrey/80 bg-surface-1 text-lightgrey transition-colors hover:border-teal/40 hover:text-teal-deep disabled:opacity-25">&uarr;</button>
                      <button type="button" title="Move down" aria-label="Move down" disabled={searching || index === visible.length - 1} onClick={function () { move(index, 1); }} className="grid h-7 w-7 place-items-center rounded-lg border border-secondgrey/80 bg-surface-1 text-lightgrey transition-colors hover:border-teal/40 hover:text-teal-deep disabled:opacity-25">&darr;</button>
                    </span>
                  )}
                  <button type="button" onClick={function () { setEditing(item); }} className="rounded-lg border border-teal/15 bg-mint-soft/60 px-2.5 py-1.5 text-teal-deep transition-colors hover:border-teal/40 hover:bg-white/[0.06]">edit</button>
                  {config.copy && <button type="button" onClick={function () { duplicate(item); }} className="rounded-lg border border-secondgrey/80 bg-surface-1 px-2.5 py-1.5 text-lightgrey transition-colors hover:border-teal/40 hover:text-teal-deep">duplicate</button>}
                  <button type="button" onClick={function () { remove(item); }} className="rounded-lg border border-transparent px-2.5 py-1.5 text-lightgrey transition-colors hover:border-error/25 hover:bg-error/5 hover:text-error">delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
