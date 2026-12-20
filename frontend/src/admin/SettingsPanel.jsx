import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import FieldForm from './FieldForm.jsx';
import { SETTINGS_FIELDS } from './resources.js';

// Website Settings. The White + Teal + Mint palette is fixed, so there is no theme
// preview here - only content, sections, links, SEO and email options.
export default function SettingsPanel({ settings: external, onSettingsChange }) {
  const [current, setCurrent] = useState(external || null);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(function () {
    setCurrent(external || null);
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

  if (loadError) return <p role="alert" className="font-mono text-xs text-error">{loadError}</p>;
  if (!current) return <p className="font-mono text-xs text-lightgrey">Loading settings...</p>;

  return (
    <div>
      {saved && (
        <p role="status" className="mb-4 border border-success/30 bg-success/5 px-3 py-2 font-mono text-xs text-success">
          Settings saved. Open public tabs update immediately.
        </p>
      )}
      <p className="mb-4 font-mono text-[10px] leading-5 text-lightgrey">
        The visual identity (White + Teal + Mint, light mode) is fixed. The Resume upload and active resume link live under Resume.
      </p>
      <FieldForm key={current.id || 'settings'} fields={SETTINGS_FIELDS} initial={current} onSubmit={save} submitLabel="Save settings" />
    </div>
  );
}
