import { useState } from 'react';
import { api } from '../api/client.js';
import { resolveMediaUrl } from '../lib/media.js';

// One form component for every admin screen. Each screen describes its form as a list of fields:
//   { name, label, type, hint, required, half, options, hideWhen, default }
// Types: text, url, number, month, textarea, tall (big textarea), select, checkbox, range,
//        lines (one item per line -> array), tags (comma separated -> array),
//        metrics (label/value pairs), skills (pick several skills), image (upload),
//        checkboxes (object of booleans -> object), order (ordered array of option values),
//        heading (section title)

function optionValue(option) {
  return option && typeof option === 'object' ? option.value : option;
}

function optionLabel(option) {
  return option && typeof option === 'object' ? option.label : String(option);
}

function firstOptionValue(field) {
  if (field.default !== undefined) return field.default;
  const options = field.options || [];
  return options.length ? optionValue(options[0]) : '';
}

function hasValue(initial, field) {
  return Boolean(initial) && Object.prototype.hasOwnProperty.call(initial, field.name) && initial[field.name] !== undefined;
}

function startValue(field, initial) {
  const value = hasValue(initial, field) ? initial[field.name] : undefined;

  if (field.type === 'checkbox') {
    if (value === undefined || value === null) return Boolean(field.default);
    return Boolean(value);
  }
  if (field.type === 'checkboxes') {
    const out = {};
    (field.options || []).forEach(function (option) {
      const key = optionValue(option);
      out[key] = value && typeof value === 'object' && key in value ? value[key] !== false : field.default !== false;
    });
    return out;
  }
  if (field.type === 'order') {
    const keys = (field.options || []).map(optionValue);
    const current = Array.isArray(value) ? value.filter(function (key) { return keys.indexOf(key) !== -1; }) : [];
    keys.forEach(function (key) { if (current.indexOf(key) === -1) current.push(key); });
    return current;
  }
  if (field.type === 'lines') return Array.isArray(value) ? value.join('\n') : '';
  if (field.type === 'tags') return Array.isArray(value) ? value.join(', ') : '';
  if (field.type === 'metrics') {
    return Array.isArray(value)
      ? value.map(function (m) { return { label: (m && m.label) || '', value: (m && m.value) || '' }; })
      : [];
  }
  if (field.type === 'skills') {
    return (Array.isArray(value) ? value : []).map(function (skill) {
      return skill && typeof skill === 'object' ? skill.id : skill;
    });
  }
  if (field.type === 'range') {
    return value === undefined || value === null || value === '' ? (field.default === undefined ? 50 : field.default) : Number(value);
  }
  if (field.type === 'select') {
    if (value === undefined || value === null || value === '') return firstOptionValue(field);
    return value;
  }
  if (field.type === 'month') {
    // Seed placeholders such as TBD are not valid <input type="month"> values; show the
    // field empty so the admin must enter the real YYYY-MM before saving.
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || '')) ? String(value) : '';
  }
  if (value === undefined || value === null) return '';
  return value;
}

function endValue(field, value) {
  if (field.type === 'lines') {
    return String(value || '').split('\n').map(function (line) { return line.trim(); }).filter(Boolean);
  }
  if (field.type === 'tags') {
    return String(value || '').split(',').map(function (tag) { return tag.trim(); }).filter(Boolean);
  }
  if (field.type === 'metrics') {
    return value
      .filter(function (m) { return String(m.label || '').trim() || String(m.value || '').trim(); })
      .map(function (m) { return { label: String(m.label || '').trim(), value: String(m.value || '').trim() }; });
  }
  if (field.type === 'range') return Number(value);
  if (field.type === 'number') {
    if (value === '' || value === null || value === undefined) return undefined;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  if (field.type === 'checkboxes') {
    const out = {};
    (field.options || []).forEach(function (option) {
      const key = optionValue(option);
      out[key] = value ? Boolean(value[key]) : true;
    });
    return out;
  }
  if (field.type === 'order') return Array.isArray(value) ? value.slice() : [];
  return value;
}

const inputClass = 'input';
const labelClass = 'label';

export default function FieldForm({ fields, initial, lookups = {}, onSubmit, onCancel, submitLabel = 'Save' }) {
  const [values, setValues] = useState(function () {
    const start = {};
    fields.forEach(function (field) {
      if (field.type !== 'heading') start[field.name] = startValue(field, initial);
    });
    return start;
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');

  function setValue(name, value) {
    setValues(function (previous) { return { ...previous, [name]: value }; });
  }

  async function uploadFor(name, file) {
    if (!file) return;
    setUploading(name);
    setError('');
    try {
      const uploaded = await api.uploadImage(file);
      setValue(name, uploaded && uploaded.url ? uploaded.url : '');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading('');
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const payload = {};
    fields.forEach(function (field) {
      if (field.type === 'heading') return;
      const value = endValue(field, values[field.name]);
      if (value !== undefined) payload[field.name] = value;
    });
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  function moveOrder(name, current, index, direction) {
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const next = current.slice();
    const moved = next[index];
    next[index] = next[target];
    next[target] = moved;
    setValue(name, next);
  }

  function renderInput(field) {
    const value = values[field.name];
    const set = function (next) { setValue(field.name, next); };

    if (field.type === 'textarea' || field.type === 'tall' || field.type === 'lines') {
      const rows = field.type === 'tall' ? 16 : field.type === 'lines' ? 4 : 4;
      return (
        <textarea
          className={inputClass + ' resize-y leading-6' + (field.type === 'tall' ? ' font-mono text-xs leading-6' : '')}
          rows={rows}
          value={value}
          required={field.required}
          placeholder={field.placeholder}
          onChange={function (e) { set(e.target.value); }}
        />
      );
    }
    if (field.type === 'select') {
      return (
        <select className={inputClass} value={value} onChange={function (e) { set(e.target.value); }}>
          {(field.options || []).map(function (option) {
            return <option key={optionValue(option)} value={optionValue(option)}>{optionLabel(option)}</option>;
          })}
        </select>
      );
    }
    if (field.type === 'checkbox') {
      return (
        <label className="flex w-fit cursor-pointer items-center gap-2.5 rounded-xl border border-secondgrey/70 bg-surface-0/40 px-3.5 py-2 text-sm text-whitish transition-colors hover:border-teal/30">
          <input type="checkbox" checked={Boolean(value)} onChange={function (e) { set(e.target.checked); }} className="h-4 w-4 accent-teal" />
          {field.checkboxLabel || 'Yes'}
        </label>
      );
    }
    if (field.type === 'checkboxes') {
      return (
        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-secondgrey/70 bg-surface-0/45 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {(field.options || []).map(function (option) {
            const key = optionValue(option);
            return (
              <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-surface-1/70 px-3 py-2 text-sm text-whitish transition-colors hover:bg-white/[0.06]">
                <input
                  type="checkbox"
                  checked={value ? value[key] !== false : true}
                  onChange={function (e) { set({ ...value, [key]: e.target.checked }); }}
                  className="h-4 w-4 accent-teal"
                />
                {optionLabel(option)}
              </label>
            );
          })}
        </div>
      );
    }
    if (field.type === 'order') {
      const labels = {};
      (field.options || []).forEach(function (option) { labels[optionValue(option)] = optionLabel(option); });
      return (
        <ol className="divide-y divide-secondgrey/70 overflow-hidden rounded-2xl border border-secondgrey/80 bg-surface-1">
          {(value || []).map(function (key, index) {
            return (
              <li key={key} className="flex items-center gap-3 px-4 py-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-mint-soft font-mono text-[10px] text-teal-deep">{String(index + 1).padStart(2, '0')}</span>
                <span className="flex-1 text-sm text-whitish">{labels[key] || key}</span>
                <button
                  type="button"
                  aria-label={'Move ' + (labels[key] || key) + ' up'}
                  disabled={index === 0}
                  onClick={function () { moveOrder(field.name, value, index, -1); }}
                  className="grid h-7 w-7 place-items-center rounded-lg border border-secondgrey/80 bg-surface-1 font-mono text-xs text-lightgrey transition-colors hover:border-teal/40 hover:text-teal-deep disabled:opacity-25"
                >
                  &uarr;
                </button>
                <button
                  type="button"
                  aria-label={'Move ' + (labels[key] || key) + ' down'}
                  disabled={index === value.length - 1}
                  onClick={function () { moveOrder(field.name, value, index, 1); }}
                  className="grid h-7 w-7 place-items-center rounded-lg border border-secondgrey/80 bg-surface-1 font-mono text-xs text-lightgrey transition-colors hover:border-teal/40 hover:text-teal-deep disabled:opacity-25"
                >
                  &darr;
                </button>
              </li>
            );
          })}
        </ol>
      );
    }
    if (field.type === 'range') {
      return (
        <div className="flex items-center gap-4 rounded-xl border border-secondgrey/70 bg-surface-0/40 px-4 py-2.5">
          <input type="range" min="0" max="100" value={value} onChange={function (e) { set(e.target.value); }} className="flex-1 accent-teal" />
          <span className="w-12 rounded-lg bg-surface-1 px-2 py-1 text-right font-mono text-xs text-teal-deep">{value}%</span>
        </div>
      );
    }
    if (field.type === 'image') {
      return (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-secondgrey bg-surface-0/40 p-4">
          {value && <img src={resolveMediaUrl(value)} alt="" className="h-20 w-20 shrink-0 rounded-xl border border-secondgrey/80 bg-surface-1 object-cover shadow-card" />}
          <div className="min-w-0">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={function (e) {
                const file = e.target.files && e.target.files[0];
                uploadFor(field.name, file);
                e.target.value = '';
              }}
              className="max-w-full font-mono text-xs text-lightgrey file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-secondgrey/80 file:bg-surface-1 file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-teal-deep hover:file:border-teal/40"
            />
            {uploading === field.name && <p className="mt-2 animate-pulse font-mono text-[10px] text-teal-deep">Uploading...</p>}
            {value && (
              <button type="button" onClick={function () { set(''); }} className="mt-2 block rounded-full border border-error/20 bg-surface-1 px-2.5 py-1 font-mono text-[10px] text-lightgrey transition-colors hover:border-error/40 hover:text-error">
                remove image
              </button>
            )}
          </div>
        </div>
      );
    }
    if (field.type === 'metrics') {
      return (
        <div>
          {value.map(function (row, index) {
            return (
              <div key={index} className="mb-2.5 flex flex-wrap gap-2 sm:flex-nowrap">
                <input
                  className={inputClass + ' min-w-0 flex-1'}
                  placeholder="Label (e.g. P95 latency)"
                  value={row.label}
                  onChange={function (e) {
                    const next = value.slice();
                    next[index] = { ...row, label: e.target.value };
                    set(next);
                  }}
                />
                <input
                  className={inputClass + ' min-w-0 flex-1'}
                  placeholder="Value (e.g. 180ms)"
                  value={row.value}
                  onChange={function (e) {
                    const next = value.slice();
                    next[index] = { ...row, value: e.target.value };
                    set(next);
                  }}
                />
                <button
                  type="button"
                  className="shrink-0 rounded-xl border border-error/20 bg-surface-1 px-3 font-mono text-xs text-lightgrey transition-colors hover:border-error/40 hover:bg-error/5 hover:text-error"
                  onClick={function () { set(value.filter(function (_, n) { return n !== index; })); }}
                >
                  remove
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="inline-flex items-center rounded-full border border-dashed border-teal/40 bg-mint-soft/50 px-3.5 py-1.5 font-mono text-[11px] text-teal-deep transition-colors hover:border-teal hover:bg-mint-soft"
            onClick={function () { set(value.concat([{ label: '', value: '' }])); }}
          >
            + add metric
          </button>
        </div>
      );
    }
    if (field.type === 'skills') {
      const all = lookups.skills || [];
      if (all.length === 0) return <p className="font-mono text-xs text-lightgrey">Add some skills first, then you can attach them here.</p>;
      return (
        <div className="flex flex-wrap gap-2">
          {all.map(function (skill) {
            const on = value.indexOf(skill.id) !== -1;
            return (
              <button
                type="button"
                key={skill.id}
                aria-pressed={on}
                onClick={function () { set(on ? value.filter(function (id) { return id !== skill.id; }) : value.concat([skill.id])); }}
                className={
                  'rounded-full border px-3 py-1.5 font-mono text-xs transition-all duration-200 ' +
                  (on ? 'border-acid bg-acid text-black shadow-[0_8px_16px_-12px_rgba(198,244,50,0.45)]' : 'border-secondgrey bg-surface-1 text-lightgrey hover:border-teal/40 hover:text-teal-deep')
                }
              >
                {skill.name}
              </button>
            );
          })}
        </div>
      );
    }

    // text, url, number, month
    const htmlType = field.type === 'month' ? 'month' : field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text';
    return (
      <input
        type={htmlType}
        className={inputClass}
        value={value}
        required={field.required}
        placeholder={field.placeholder}
        onChange={function (e) { set(e.target.value); }}
      />
    );
  }

  return (
    <form onSubmit={submit} className="animate-enter rounded-2xl border border-secondgrey/80 bg-surface-1/95 p-4 shadow-card backdrop-blur sm:p-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {fields.map(function (field, index) {
          if (field.type !== 'heading' && field.hideWhen && field.hideWhen(values)) return null;

          if (field.type === 'heading') {
            return (
              <div key={'h' + index} className="border-b border-secondgrey/70 pb-2.5 pt-3 first:pt-0 sm:col-span-2">
                <p className="eyebrow">{field.label}</p>
              </div>
            );
          }

          return (
            <div key={field.name} className={field.half ? '' : 'sm:col-span-2'}>
              <label className={labelClass}>{field.label}{field.required ? ' *' : ''}</label>
              {renderInput(field)}
              {field.hint && <p className="mt-2 font-mono text-[10px] leading-4 text-lightgrey">{field.hint}</p>}
            </div>
          );
        })}
      </div>

      {error && <p role="alert" className="mt-5 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" disabled={saving || uploading !== ''} className="btn-primary">
          {saving ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
