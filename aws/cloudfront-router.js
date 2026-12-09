// CloudFront Function (cloudfront-js-2.0), attached to viewer-request on the
// fluvio-website distribution. It does two things GitHub Pages did for free:
//
// 1. Redirects www.fluvio.com.au to https://fluvio.com.au (the main address).
// 2. Maps page URLs to the index.html files Astro writes:
//      /            -> /index.html   (also covered by DefaultRootObject)
//      /about       -> /about/index.html
//      /about/      -> /about/index.html
//    Paths whose last segment has a dot (/_astro/x.css, /robots.txt) are left
//    alone.
//
// Edit here, then republish with aws cloudfront update-function and
// publish-function (test first with test-function).

// CloudFront calls `handler` by name; the runtime does not support exports.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function handler(event) {
  var request = event.request;
  var host = request.headers.host ? request.headers.host.value : '';

  if (host === 'www.fluvio.com.au') {
    var query = [];
    var qs = request.querystring;
    for (var key in qs) {
      if (qs[key].multiValue) {
        qs[key].multiValue.forEach(function (v) {
          query.push(key + '=' + v.value);
        });
      } else {
        query.push(qs[key].value === '' ? key : key + '=' + qs[key].value);
      }
    }
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: 'https://fluvio.com.au' + request.uri + (query.length ? '?' + query.join('&') : '') },
      },
    };
  }

  var uri = request.uri;
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (uri.split('/').pop().indexOf('.') === -1) {
    request.uri = uri + '/index.html';
  }
  return request;
}
