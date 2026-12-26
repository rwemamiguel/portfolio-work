import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import FieldForm from './FieldForm.jsx';
import { SETTINGS_FIELDS } from './resources.js';
import { FormSkeleton } from '../components/Skeleton.jsx';

// Website Settings. The black-and-white dark identity is fixed, so there is no theme
// preview here - only content, sections, links, SEO and email options.
export default function SettingsPanel({ settings: external, onSettingsChange }) {
  const [current, setCurrent] = useState(external || null);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(function () {
    setCurrent(external || null);
    setSaved(false);
  }, [external]);

  useEffect(function () {
    if (external) return undefined;
    let active = true;
    api.getSettings()
      .then(function (data) { if (active) setCurrent(data); })
      .catch(function (err) { if (active) setLoadError(err.message); });
    return function () { active = false; };
  }, [external]);

  async function save(payload) {
    const updated = await api.updateSettings(payload);
    setCurrent(updated);
    setSaved(true);
    if (onSettingsChange) onSettingsChange(updated);
  }

  if (loadError) return <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{loadError}</p>;
  if (!current) return <FormSkeleton rows={5} />;

  return (
    <div className="animate-enter">
      {saved && (
        <p role="status" className="mb-4 rounded-xl border border-success/25 bg-success/5 px-4 py-3 font-mono text-xs leading-5 text-success">
          Settings saved. Open public tabs update immediately.
        </p>
      )}
      <p className="mb-4 rounded-xl border border-acid/15 bg-acid/[0.06] px-4 py-3 font-mono text-[10px] leading-5 text-lightgrey">
        The visual identity (near-black &amp; acid-lime, dark mode) is fixed. The Resume upload and active resume link live under Resume.
      </p>
      <FieldForm
        key={current.id || 'settings'}
        fields={SETTINGS_FIELDS}
        initial={current}
        onSubmit={save}
        onChange={function () { if (saved) setSaved(false); }}
        submitLabel="Save settings"
      />
    </div>
  );
}
