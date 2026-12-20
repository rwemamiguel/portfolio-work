import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { formatBytes, formatDateTime } from '../lib/format.js';

const LIMIT = 24;
const TYPE_FILTERS = [
  { value: '', label: 'All files' },
  { value: 'image', label: 'Images' },
  { value: 'resume', label: 'Resumes' },
];

// Media Library: every file uploaded to Cloudinary (project images, blog covers, profile
// photos, resume PDFs). Uploads here return a URL you can paste or use via the forms' image picker.
export default function MediaLibraryPanel({ settings }) {
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [working, setWorking] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const requestRef = useRef(0);
  const fileInputRef = useRef(null);
  const copyTimerRef = useRef(null);

  const canCopy = typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function';

  useEffect(function () {
    const timer = window.setTimeout(function () { setQuery(queryInput.trim()); }, 350);
    return function () { window.clearTimeout(timer); };
  }, [queryInput]);

  useEffect(function () { setPage(1); }, [query, typeFilter]);

  useEffect(function () {
    return function () { if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current); };
  }, []);

  const load = useCallback(function () {
    const requestId = ++requestRef.current;
    return api.listMedia({
      q: query || undefined,
      type: typeFilter || undefined,
      page: page,
      limit: LIMIT,
    })
      .then(function (data) {
        if (requestId !== requestRef.current) return;
        setResult({
          items: Array.isArray(data && data.items) ? data.items : [],
          total: Number(data && data.total) || 0,
          page: Number(data && data.page) || 1,
          pages: Number(data && data.pages) || 1,
        });
        setError('');
      })
      .catch(function (err) {
        if (requestId !== requestRef.current) return;
        setError(err.message);
      })
      .finally(function () {
        if (requestId === requestRef.current) setLoading(false);
      });
  }, [query, typeFilter, page]);

  useEffect(function () {
    setLoading(true);
    load();
  }, [load]);

  useEffect(function () {
    if (result && result.items.length === 0 && result.page > result.pages) setPage(result.pages);
  }, [result]);

  async function upload(event) {
    event.preventDefault();
    if (!file || uploading) return;
    setUploadError('');
    setNotice('');
    setActionError('');
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Images must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const data = await api.uploadImage(file);
      setNotice('Uploaded ' + (data && data.url ? data.url : 'image') + '.');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (page === 1) await load();
      else setPage(1);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function remove(item) {
    if (!window.confirm('Delete "' + (item.originalName || item.publicId) + '" from Cloudinary? Content that still uses this URL will show a broken file.')) return;
    setWorking('delete-' + item.id);
    setActionError('');
    setNotice('');
    try {
      await api.deleteMedia(item.id);
      setNotice('File deleted from Cloudinary.');
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setWorking('');
    }
  }

  async function copyUrl(item) {
    if (!canCopy) return;
    setActionError('');
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(function () { setCopiedId(null); }, 1800);
    } catch (err) {
      setActionError('Could not copy the URL automatically. Select and copy it from the address below.');
    }
  }

  const items = result ? result.items : [];
  const hasFilters = query !== '' || typeFilter !== '';

  return (
    <div className="space-y-4">
      {/* Upload */}
      <form onSubmit={upload} className="flex flex-wrap items-end gap-3 border border-secondgrey bg-white p-4">
        <div className="min-w-[220px] flex-1">
          <label className="label" htmlFor="media-upload">Upload image</label>
          <input
            id="media-upload"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={function (e) { setFile((e.target.files && e.target.files[0]) || null); setUploadError(''); }}
            className="block w-full font-mono text-xs text-lightgrey file:mr-3 file:border file:border-secondgrey file:bg-surface-0 file:px-3 file:py-1.5 file:font-mono file:text-xs file:text-whitish hover:file:border-teal"
          />
          <p className="mt-1.5 font-mono text-[10px] text-lightgrey">JPEG, PNG, WEBP or GIF · up to 5 MB. Files go to Cloudinary folder portfolio/images.</p>
        </div>
        <button type="submit" className="btn-primary" disabled={!file || uploading}>
          {uploading ? 'Uploading...' : 'Upload image'}
        </button>
      </form>

      {uploadError && <p role="alert" className="border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">{uploadError}</p>}
      {error && <p role="alert" className="border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">{error}</p>}
      {actionError && <p role="alert" className="border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">{actionError}</p>}
      {notice && <p role="status" className="break-all border border-success/30 bg-success/5 px-4 py-3 font-mono text-xs text-success">{notice}</p>}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 border border-secondgrey bg-white p-4">
        <div className="flex gap-1" role="group" aria-label="Filter files by type">
          {TYPE_FILTERS.map(function (option) {
            const active = typeFilter === option.value;
            return (
              <button
                key={option.value || 'all'}
                type="button"
                aria-pressed={active}
                onClick={function () { setTypeFilter(option.value); }}
                className={'border px-3 py-1.5 font-mono text-[11px] transition-colors ' + (active ? 'border-teal bg-teal text-white' : 'border-secondgrey bg-white text-lightgrey hover:border-teal/50 hover:text-whitish')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <input
          type="search"
          aria-label="Search media files"
          placeholder="Search by file name, public id or folder..."
          value={queryInput}
          onChange={function (e) { setQueryInput(e.target.value); }}
          className="input-sm min-w-[200px] flex-1"
        />
        <span className="font-mono text-[10px] text-lightgrey">
          {result ? result.total + (result.total === 1 ? ' file' : ' files') : '...'}
        </span>
      </div>

      {loading && items.length === 0 ? (
        <p className="border border-dashed border-secondgrey bg-white px-6 py-12 text-center font-mono text-xs text-lightgrey">Loading media...</p>
      ) : items.length === 0 ? (
        <div className="border border-dashed border-secondgrey bg-white px-6 py-12 text-center">
          <p className="font-display text-lg text-whitish">No files here</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-lightgrey">
            {hasFilters
              ? 'No files match these filters.'
              : 'Upload an image above or from any image field in the dashboard.'}
          </p>
          {hasFilters && (
            <button type="button" className="btn-secondary btn-xs mt-4" onClick={function () { setQueryInput(''); setQuery(''); setTypeFilter(''); }}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(function (item) {
            const isImage = item.type !== 'resume';
            const activeResume = item.type === 'resume' && settings && settings.resumeUrl && settings.resumeUrl === item.url;
            return (
              <article key={item.id} className="flex min-w-0 flex-col border border-secondgrey bg-white">
                {isImage && item.url ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="block aspect-video overflow-hidden border-b border-secondgrey bg-surface-0">
                    <img src={item.url} alt={item.originalName || 'Uploaded image'} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  </a>
                ) : (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex aspect-video flex-col items-center justify-center gap-1 border-b border-secondgrey bg-surface-0 font-mono text-xs text-teal-deep">
                    <span className="border border-teal/40 bg-mint-soft px-2 py-1 font-mono text-[10px] uppercase tracking-[0.15em]">PDF</span>
                    <span className="max-w-full truncate px-4 text-[10px] text-lightgrey">{item.originalName || 'Resume PDF'}</span>
                  </a>
                )}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-medium text-whitish" title={item.originalName || item.publicId}>{item.originalName || item.publicId}</p>
                    <span className="badge shrink-0 border-secondgrey bg-surface-0 text-lightgrey">{item.type || 'image'}</span>
                  </div>
                  <p className="mt-1 break-all font-mono text-[10px] text-lightgrey">{item.publicId}</p>
                  <p className="mt-1 font-mono text-[10px] text-lightgrey">
                    {[item.format ? String(item.format).toUpperCase() : '', formatBytes(item.bytes), item.width && item.height ? item.width + '×' + item.height : '', formatDateTime(item.createdAt)].filter(Boolean).join(' · ')}
                  </p>
                  {activeResume && (
                    <p className="mt-2 border border-teal/30 bg-mint-soft px-2 py-1.5 font-mono text-[10px] leading-4 text-teal-deep">
                      This is the active resume shown on the public site. Replace or reset it under Resume before deleting it here.
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    <button type="button" className="btn-secondary btn-xs" disabled={!canCopy} title={canCopy ? 'Copy the public URL' : 'Clipboard is not available in this browser'} onClick={function () { copyUrl(item); }}>
                      {copiedId === item.id ? 'Copied' : 'Copy URL'}
                    </button>
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-xs">Open</a>
                    <button
                      type="button"
                      className="btn-danger btn-xs ml-auto"
                      disabled={working !== '' || activeResume}
                      title={activeResume ? 'Replace or reset the active resume first' : undefined}
                      onClick={function () { remove(item); }}
                    >
                      {working === 'delete-' + item.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {result && result.pages > 1 && (
        <div className="flex items-center justify-between gap-2 border border-secondgrey bg-white px-3 py-2.5">
          <button type="button" className="btn-secondary btn-xs" disabled={page <= 1} onClick={function () { setPage(page - 1); }}>&larr; Prev</button>
          <span className="font-mono text-[10px] text-lightgrey">Page {result.page} of {result.pages}</span>
          <button type="button" className="btn-secondary btn-xs" disabled={page >= result.pages} onClick={function () { setPage(page + 1); }}>Next &rarr;</button>
        </div>
      )}
    </div>
  );
}
