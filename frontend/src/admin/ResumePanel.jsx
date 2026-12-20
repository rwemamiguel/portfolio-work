import { useRef, useState } from 'react';
import { api, API_URL } from '../api/client.js';

function resolveAssetUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return API_URL + (value.charAt(0) === '/' ? value : '/' + value);
}

// Resume: either an uploaded PDF stored in Cloudinary (settings.resumeUrl) or the PDF
// generated live from the portfolio data at GET /api/resume. Uploading replaces the public
// Resume link; resetting goes back to the generated version.
export default function ResumePanel({ settings, onSettingsChange }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inputRef = useRef(null);

  const uploadedUrl = settings && settings.resumeUrl ? resolveAssetUrl(settings.resumeUrl) : '';
  const generatedUrl = API_URL + '/api/resume';
  const currentUrl = uploadedUrl || generatedUrl;
  const hasUpload = Boolean(uploadedUrl);

  async function upload(event) {
    event.preventDefault();
    if (!file || uploading || resetting) return;
    setError('');
    setNotice('');
    if (file.size > 5 * 1024 * 1024) {
      setError('The resume PDF must be 5 MB or smaller.');
      return;
    }
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') {
      setError('Choose a PDF file.');
      return;
    }
    setUploading(true);
    try {
      const data = await api.uploadResume(file);
      if (data && data.settings && onSettingsChange) onSettingsChange(data.settings);
      setNotice('Resume uploaded. The public Resume link now serves your PDF.');
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function reset() {
    if (!window.confirm('Remove the uploaded resume and go back to the PDF generated from your portfolio data?')) return;
    setError('');
    setNotice('');
    setResetting(true);
    try {
      const data = await api.resetResume();
      if (data && data.settings && onSettingsChange) onSettingsChange(data.settings);
      setNotice('Uploaded resume removed. The public site now serves the generated PDF again.');
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="border border-teal/30 bg-mint-soft p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-teal-deep">Active resume</p>
        <p className="mt-2 font-display text-xl font-semibold text-whitish">
          {hasUpload ? 'Uploaded PDF' : 'Generated from your portfolio data'}
        </p>
        <p className="mt-1 font-mono text-[10px] leading-5 text-lightgrey">
          {hasUpload
            ? 'The public Resume buttons open the Cloudinary PDF below. The generated PDF is still available at /api/resume.'
            : 'Every Resume button serves a PDF generated on request from your saved profile, experience, projects and skills.'}
        </p>
        {hasUpload && <p className="mt-2 break-all font-mono text-[10px] text-lightgrey">{uploadedUrl}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={currentUrl} target="_blank" rel="noopener noreferrer" className="btn-primary btn-xs">Open current resume &#8599;</a>
          <a href={generatedUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-xs">Open generated PDF</a>
        </div>
      </div>

      {error && <p role="alert" className="border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">{error}</p>}
      {notice && <p role="status" className="border border-success/30 bg-success/5 px-4 py-3 font-mono text-xs text-success">{notice}</p>}

      <form onSubmit={upload} className="border border-secondgrey bg-white p-6">
        <p className="eyebrow">Upload a resume PDF</p>
        <p className="mt-1 text-sm leading-6 text-lightgrey">
          Replaces the public Resume link for every visitor. PDF only, up to 5 MB. The file is stored in Cloudinary folder portfolio/resumes.
        </p>
        <div className="mt-4 max-w-xl">
          <label className="label" htmlFor="resume-file">PDF file</label>
          <input
            id="resume-file"
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={function (e) { setFile((e.target.files && e.target.files[0]) || null); setError(''); }}
            className="block w-full font-mono text-xs text-lightgrey file:mr-3 file:border file:border-secondgrey file:bg-surface-0 file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-whitish hover:file:border-teal"
          />
          {file && <p className="mt-1.5 font-mono text-[10px] text-lightgrey">Selected: {file.name}</p>}
        </div>
        <button type="submit" className="btn-primary mt-5" disabled={!file || uploading || resetting}>
          {uploading ? 'Uploading...' : 'Upload resume'}
        </button>
      </form>

      <div className="border border-secondgrey bg-white p-6">
        <p className="eyebrow">Generated PDF</p>
        <p className="mt-2 text-sm leading-6 text-lightgrey">
          The generated resume is always available at <span className="font-mono text-xs text-whitish">GET /api/resume</span>. It is built from:
        </p>
        <ul className="mt-3 grid gap-1.5 text-sm text-lightgrey sm:grid-cols-2">
          {['Full name, title, tagline and contact line', 'Profile bio', 'Experience entries with highlights', 'Up to four featured projects', 'Skills grouped by category', 'Interests'].map(function (line) {
            return (
              <li key={line} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 bg-teal" aria-hidden="true" />
                <span>{line}</span>
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn-secondary mt-5" disabled={!hasUpload || uploading || resetting} onClick={reset}>
          {resetting ? 'Resetting...' : 'Remove uploaded resume & use generated PDF'}
        </button>
        {!hasUpload && <p className="mt-2 font-mono text-[10px] text-lightgrey">No uploaded resume is active right now.</p>}
      </div>
    </div>
  );
}
