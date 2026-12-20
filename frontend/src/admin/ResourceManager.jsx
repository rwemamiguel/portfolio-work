import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import FieldForm from './FieldForm.jsx';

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
      <div>
        <p className="mb-4 font-mono text-xs text-lightgrey">{editing ? 'Editing' : 'New'} {config.singular}</p>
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
    <div>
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
            className="input-sm min-w-[180px] flex-1"
          />
        )}
        <span className="ml-auto font-mono text-[10px] text-lightgrey">{items.length} total</span>
      </div>

      {error && <p role="alert" className="mb-4 border border-error/30 bg-error/5 px-3 py-2 font-mono text-xs text-error">{error}</p>}

      {loading ? (
        <p className="font-mono text-xs text-lightgrey">Loading...</p>
      ) : items.length === 0 ? (
        <p className="border border-dashed border-secondgrey px-6 py-12 text-center text-sm text-lightgrey">
          Nothing here yet. Add your first {config.singular}.
        </p>
      ) : (
        <div className="border border-secondgrey bg-surface-1">
          {visible.map(function (item, index) {
            return (
              <div key={item.id} className="flex items-center gap-4 border-b border-secondgrey px-4 py-3 last:border-b-0">
                <span className="w-6 shrink-0 font-mono text-[10px] text-muted">{String(index + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-whitish">{config.rowTitle(item)}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-lightgrey">{config.rowSubtitle(item)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono text-xs">
                  {config.reorderable && (
                    <span className="flex gap-1">
                      <button type="button" title="Move up" aria-label="Move up" disabled={searching || index === 0} onClick={function () { move(index, -1); }} className="px-1 text-lightgrey hover:text-teal-deep disabled:opacity-25">&uarr;</button>
                      <button type="button" title="Move down" aria-label="Move down" disabled={searching || index === visible.length - 1} onClick={function () { move(index, 1); }} className="px-1 text-lightgrey hover:text-teal-deep disabled:opacity-25">&darr;</button>
                    </span>
                  )}
                  <button type="button" onClick={function () { setEditing(item); }} className="text-teal-deep hover:underline">edit</button>
                  {config.copy && <button type="button" onClick={function () { duplicate(item); }} className="text-lightgrey hover:text-whitish">duplicate</button>}
                  <button type="button" onClick={function () { remove(item); }} className="text-lightgrey hover:text-error">delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
