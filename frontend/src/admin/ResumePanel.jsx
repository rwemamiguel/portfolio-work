import { useRef, useState } from 'react';
import { api, API_URL } from '../api/client.js';

const FILE_INPUT_CLASS = 'block w-full cursor-pointer rounded-xl border border-secondgrey/80 bg-surface-0/50 font-mono text-xs text-lightgrey file:mr-3 file:cursor-pointer file:rounded-l-xl file:border-0 file:border-r file:border-secondgrey/80 file:bg-mint-soft file:px-4 file:py-3 file:font-mono file:text-xs file:font-medium file:text-teal-deep hover:file:bg-mint';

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
    <div className="animate-enter space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-teal/20 bg-gradient-to-br from-mint-soft via-white to-white p-5 shadow-card sm:p-6">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-teal/10 blur-2xl" />
        <div className="relative">
          <p className="eyebrow">Active resume</p>
          <p className="mt-3 font-display text-xl font-semibold tracking-tight text-whitish">
            {hasUpload ? 'Uploaded PDF' : 'Generated from your portfolio data'}
          </p>
          <p className="mt-2 max-w-2xl font-mono text-[10px] leading-5 text-lightgrey">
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
      </div>

      {error && <p role="alert" className="rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-success/25 bg-success/5 px-4 py-3 font-mono text-xs leading-5 text-success">{notice}</p>}

      <form onSubmit={upload} className="rounded-2xl border border-secondgrey/80 bg-white/95 p-6 shadow-card backdrop-blur">
        <p className="eyebrow">Upload a resume PDF</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-lightgrey">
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
            className={FILE_INPUT_CLASS}
          />
          {file && <p className="mt-2 font-mono text-[10px] text-lightgrey">Selected: {file.name}</p>}
        </div>
        <button type="submit" className="btn-primary mt-5" disabled={!file || uploading || resetting}>
          {uploading ? 'Uploading...' : 'Upload resume'}
        </button>
      </form>

      <div className="rounded-2xl border border-secondgrey/80 bg-white/95 p-6 shadow-card backdrop-blur">
        <p className="eyebrow">Generated PDF</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-lightgrey">
          The generated resume is always available at <span className="rounded-md bg-surface-0 px-1.5 py-0.5 font-mono text-xs text-teal-deep">GET /api/resume</span>. It is built from:
        </p>
        <ul className="mt-4 grid gap-2.5 text-sm text-lightgrey sm:grid-cols-2">
          {['Full name, title, tagline and contact line', 'Profile bio', 'Experience entries with highlights', 'Up to four featured projects', 'Skills grouped by category', 'Interests'].map(function (line) {
            return (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-teal/20 bg-mint-soft text-[9px] text-teal-deep" aria-hidden="true">&#10003;</span>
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
