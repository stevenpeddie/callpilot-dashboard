/* Signs Timesheet Lane and Availability in with the person's CallPilot login and gives them live data.
   The pages ask for the same readings as before; only where the answers come from has changed. */
(function () {
  var base = '', saved = {}, revision = 0, timer = 0, saving = null, listeners = [];
  var cookie = function (name) { return (document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]+)')) || [])[1]; };
  function fail(status, data) {
    var text = data && (data.detail || [].concat.apply([], Object.values(data))[0]), error = new Error(typeof text === 'string' ? text : 'CallPilot could not do this. Try again.');
    error.status = status; error.code = (data && data.code) || ''; error.retryable = !!(data && data.retryable); return error;
  }
  function send(path, method, body) {
    var access = cookie('access'), headers = access ? { Authorization: 'Bearer ' + access } : {};
    if (body) headers['content-type'] = 'application/json';
    return fetch(base + path, { method: method || 'GET', cache: 'no-store', headers: headers, body: body ? JSON.stringify(body) : undefined }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) { if (!response.ok) throw fail(response.status, data); return data; });
    });
  }
  /* An expired sign-in is renewed by the CallPilot page around this one. */
  function call(path, method, body) {
    return send(path, method, body).catch(function (error) {
      if (error.status !== 401 || !cookie('refresh')) throw error;
      return send('/token/refresh', 'POST', { refresh: cookie('refresh') }).then(function (data) {
        ['access', 'refresh'].forEach(function (name) { if (data[name]) document.cookie = name + '=' + data[name] + ';max-age=604800;path=/'; });
        return send(path, method, body);
      }, function () { throw error; });
    });
  }
  function notice(text) {
    var bar = document.getElementById('laneNotice');
    if (!bar) { bar = document.createElement('div'); bar.id = 'laneNotice'; bar.setAttribute('role', 'alert'); bar.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:200;max-width:90vw;background:#0b0b0c;color:#fff;border:1px solid #444;border-radius:10px;padding:12px 18px;font:600 14px Inter,system-ui,sans-serif'; document.body.appendChild(bar); }
    bar.textContent = text; clearTimeout(bar.timer); bar.timer = setTimeout(function () { bar.remove(); }, 9000);
  }
  /* Timesheets are kept on the server for the whole office, not in one browser. */
  function flush() {
    clearTimeout(timer); timer = 0;
    if (saving) return saving.then(flush);
    var values = {}, any = false;
    listeners.splice(0).forEach(function (key) { values[key] = saved[key]; any = true; });
    if (!any) return Promise.resolve();
    saving = call('/lanes/live/timesheets/', 'PUT', { values: values, revision: revision }).then(function (data) { revision = data.revision; saving = null; }, function (error) {
      saving = null;
      if (error.status === 409) { notice('Someone else changed the timesheets, so your last change was not saved. Loading the latest.'); setTimeout(function () { location.reload(); }, 1800); return new Promise(function () {}); }
      Object.keys(values).forEach(function (key) { if (listeners.indexOf(key) < 0) listeners.push(key); });
      notice('Not saved yet: ' + error.message); timer = setTimeout(flush, 15000); throw error;
    });
    return saving;
  }
  var store = {
    getItem: function (key) { return key in saved ? saved[key] : null; },
    setItem: function (key, value) { if (saved[key] === value) return; saved[key] = value; if (listeners.indexOf(key) < 0) listeners.push(key); clearTimeout(timer); timer = setTimeout(function () { flush().catch(function () {}); }, 700); },
    removeItem: function (key) { store.setItem(key, ''); },
    reload: function () { flush().then(function () { location.reload(); }, function () {}); },
    waiting: function () { return listeners.length > 0 || !!saving; }
  };
  window.addEventListener('beforeunload', function (event) { if (store.waiting()) { flush().catch(function () {}); event.preventDefault(); } });
  function download(options) {
    var url = URL.createObjectURL(options.data instanceof Blob ? options.data : new Blob([options.data])), link = document.createElement('a');
    link.href = url; link.download = options.filename; document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    return Promise.resolve();
  }
  window.claude = { use: function (name) {
    return Promise.resolve(name === 'mcp' ? { callTool: function (server, tool, args) { return call('/lanes/live/tool/', 'POST', { tool: tool, arguments: args }); } } : name === 'downloads' ? { save: download } : null);
  } };
  /* White or black, the same as the rest of CallPilot. */
  function colour() { var dark = false; try { dark = window.parent.document.documentElement.classList.contains('dark'); } catch (e) {} document.documentElement.dataset.mode = dark ? '' : 'white'; document.documentElement.dataset.set = '1'; }
  colour();
  try { new MutationObserver(colour).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
  window.LaneLive = {
    call: call, notice: notice, store: store,
    /* The page's own script waits here until its data has arrived. */
    start: function (load) {
      fetch('/api/public-config').then(function (response) { return response.json(); }).then(function (config) { base = config.api_base; return load(call); }).then(function (data) {
        if (data && data.values) { saved = Object.assign({}, data.values); revision = data.revision; }
        window.LANE = data || {};
        document.querySelectorAll('script[type="text/lane"]').forEach(function (old) { var script = document.createElement('script'); script.textContent = old.textContent; old.replaceWith(script); });
      }).catch(function (error) {
        console.error(error);
        var box = document.createElement('div'); box.setAttribute('role', 'alert'); box.style.cssText = 'padding:48px 24px;text-align:center;font:500 15px/1.5 Inter,system-ui,sans-serif'; box.textContent = error.status === 401 ? 'Your sign-in has ended. Refresh CallPilot and sign in again.' : error.message;
        document.body.replaceChildren(box);
      });
    }
  };
})();
