// Cloudinary can resize and compress an image on the fly by adding a few words to its URL.
// "w_800,f_auto,q_auto" = at most 800px wide, best format for the browser, automatic quality.
// Anything that is not a Cloudinary image is returned unchanged.
export function optimizeImage(url, width) {
  if (!url) return url;
  if (url.indexOf('res.cloudinary.com') !== -1 && url.indexOf('/upload/') !== -1 && width) {
    return url.replace('/upload/', '/upload/f_auto,q_auto,w_' + width + '/');
  }
  return url;
}
